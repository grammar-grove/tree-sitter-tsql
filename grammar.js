/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const ddl = require("./grammar/ddl.js");
const dml = require("./grammar/dml.js");
const expressions = require("./grammar/expressions.js");
const query = require("./grammar/query.js");
const statements = require("./grammar/statements.js");
const server = require("./grammar/server.js");
const tokens = require("./grammar/tokens.js");
const RESERVED = require("./grammar/reserved.js");
const { kw, commaSep1, parens } = require("./grammar/utils.js");

// Keywords that are not reserved, so they also name things. ~keep
const NAME_KEYWORDS = [
  "CAST",
  "CUBE",
  "IIF",
  "LEADING",
  "TRAILING",
  "BOTH",
  "MATCH",
  "NEXT",
  "PARSE",
  "PRECISION",
  "PREDICT",
  "REGEXP_LIKE",
  "ROLLUP",
  "TRY_CAST",
  "TRY_PARSE",
];

module.exports = grammar({
  name: "tsql",

  extras: ($) => [/\s/, $.comment, $.sqlcmd_command],

  // Block comments nest, which a token pattern cannot express. A delimited name is scanned so that `--` or `/*`
  // inside it does not start a comment. `GO` ends a batch only
  // where nothing but blanks, comments or a `;` stands before it on its line. The `;` in front of such a `GO` and the
  // name of a label are scanned because only the text after them tells them apart. The sentinel is valid only during
  // error recovery. `_never` is not scanned: it keeps the reserved words that no rule uses in the lexer, which only
  // accepts reserved words it knows. ~keep
  externals: ($) => [
    $.comment,
    $._bracket_name,
    $._quoted_name,
    $._go,
    $._semicolon_before_go,
    $._label_name,
    $._error_sentinel,
    $._never,
  ],

  word: ($) => $._identifier,

  // A reserved word is never a name, so the statement that follows a query is not read as an alias. Module bodies
  // are kept as tokens and use the empty set. ~keep
  reserved: {
    global: (_) => [
      ...["SELECT", "NULL", "DEFAULT", "AS", "ASC", "DESC", ...RESERVED].map((word) => new RegExp(word, "i")),
    ],
    none: (_) => [],
  },

  conflicts: ($) => [
    [$.predicate, $._reserved_function_word],
    [$.column_option, $.collation_],
    [$.principal_option],
    [$.sequence_option],
    [$._function_name, $.set_statement],
    [$.table_type],
    [$.iif_expression, $.keyword],
    [$.cast_expression, $.keyword],
    [$.expression],
    [$._storage],
    [$.full_column_name, $.method_name],
    [$.object_name, $.full_table_name],
    [$.object_name, $.full_column_name],
    [$.batch],
    [$.subquery, $.query_expression],
    [$.transaction_statement],
    [$.rollup, $.keyword],
    [$.predict, $.keyword],
    [$.predicate, $.keyword],
    [$._reserved_function_word, $.openrowset_bulk],
    [$._reserved_function_word, $._datasource_word],
    // A word after an object definition is one of its options or begins the next statement. ~keep
    [$.object_statement],
    [$.database_statement],
    [$.function_call, $.keyword],
  ],

  rules: {
    // Only `GO` or the end of the file ends a batch.
    tsql_file: ($) => seq(repeat($.batch), optional(alias($._last_batch, $.batch))),

    batch: ($) => choice($.go_statement, seq($._batch_body, repeat1($.go_statement))),

    _last_batch: ($) => $._batch_body,

    _batch_body: ($) =>
      choice(
        seq($.execute_body_batch, repeat($.sql_clauses)),
        repeat1($.sql_clauses),
        // Empty statements may stand alone in a batch.
        seq(repeat1($._semicolon), repeat($.sql_clauses)),
        // A procedure, function or view is the only statement of its batch.
        $._module,
      ),

    _module: ($) => choice($.create_procedure, $.create_function, $.create_view, $.create_trigger),

    go_statement: ($) =>
      prec.right(
        seq(
          alias($._go, "GO"),
          optional(choice(field("count", $.integer), seq($._never, choice(...RESERVED.map((word) => kw(word)))))),
          repeat($._semicolon),
        ),
      ),

    // The first statement of a batch may call a procedure without `EXEC`.
    execute_body_batch: ($) =>
      prec.left(
        seq(
          $.func_proc_name_server_database_schema,
          optional(seq($.execute_statement_arg, repeat(seq(",", $.execute_statement_arg)))),
          optional($._semicolon),
        ),
      ),

    func_proc_name_server_database_schema: ($) =>
      choice(
        seq($._datasource_prefix, field("procedure", $.id_)),
        seq(
          optional(field("server", $.id_)),
          ".",
          optional(field("database", $.id_)),
          ".",
          optional(field("schema", $.id_)),
          ".",
          field("procedure", $.id_),
        ),
        $.func_proc_name_database_schema,
      ),

    func_proc_name_database_schema: ($) =>
      choice(
        seq(optional(field("database", $.id_)), ".", optional(field("schema", $.id_)), ".", field("procedure", $.id_)),
        $.func_proc_name_schema,
      ),

    func_proc_name_schema: ($) =>
      prec.right(seq(optional(seq(field("schema", $.id_), ".")), field("procedure", $.id_))),

    execute_statement_arg: ($) =>
      choice(
        prec.left(seq($.execute_statement_arg_unnamed, repeat(seq(",", $.execute_statement_arg)))),
        prec.left(seq($.execute_statement_arg_named, repeat(seq(",", $.execute_statement_arg_named)))),
      ),

    execute_statement_arg_named: ($) => seq(field("name", $.LOCAL_ID_), "=", field("value", $.execute_parameter)),

    execute_statement_arg_unnamed: ($) => field("value", $.execute_parameter),

    // `_name` leaves out the keywords, so a `GO` on the next line is not read as an argument. ~keep
    execute_parameter: ($) =>
      choice(
        $.constant,
        seq($.LOCAL_ID_, optional($.OUTPUT)),
        alias($._name, $.id_),
        $.default,
        seq($.null_, optional($.OUTPUT)),
      ),

    LOCAL_ID_: (_) => choice(token(tokens.LOCAL_ID), token(tokens.TEMPLATE_VARIABLE)),
    OUTPUT: (_) => choice(kw("OUT"), kw("OUTPUT")),

    default: (_) => /DEFAULT/i,
    null_: (_) => /NULL/i,
    select: (_) => /SELECT/i,
    as: (_) => /AS/i,
    asc_: (_) => /ASC/i,
    desc_: (_) => /DESC/i,

    constant: ($) => choice($.string_lit, $.binary, seq(optional("-"), choice($.decimal_, $.float_, $.real_))),

    sql_clauses: ($) =>
      prec.right(
        seq(
          choice(
            $.dml_clause,
            $.another_statement,
            $.create_table,
            $.alter_table,
            $.drop_statement,
            $.create_index,
            $.alter_index,
            $.create_schema,
            $.create_type,
            $.create_synonym,
            $.create_sequence,
            $.create_principal,
            $.master_key,
            $.symmetric_key_statement,
            $.create_partition_function,
            $.create_partition_scheme,
            $.security_policy,
            $.create_statistics,
            $.create_xml_schema,
            $.create_fulltext,
            $.authorization_statement,
            $.database_statement,
          ),
          repeat($._semicolon),
        ),
      ),

    _semicolon: ($) => choice(";", alias($._semicolon_before_go, ";")),

    another_statement: ($) =>
      choice(
        $.execute_statement,
        $.execute_as_statement,
        $.use_statement,
        $.set_statement,
        $.transaction_statement,
        $.block_statement,
        $.try_statement,
        $.if_statement,
        $.while_statement,
        $.break_statement,
        $.continue_statement,
        $.return_statement,
        $.goto_statement,
        $.label_statement,
        $.waitfor_statement,
        $.print_statement,
        $.raiserror_statement,
        $.throw_statement,
        $.declare_statement,
        $.cursor_statement,
        $.fetch_statement,
        $.permission_statement,
        $.truncate_statement,
        $.dbcc_statement,
        $.update_statistics,
        $.backup_statement,
        $.bulk_insert,
        $.trigger_toggle,
        $.simple_statement,
        $.object_statement,
        $.begin_dialog,
        $.conversation_timer,
        $.alter_partition,
        $.schema_transfer,
        $.create_default,
        $.create_rule,
        $.send_statement,
        $.end_conversation,
        $.move_conversation,
        $.receive_statement,
        $.get_conversation_group,
      ),

    // No precedence: a name on the next line can also be a label. ~keep
    transaction_statement: ($) =>
      choice(
        seq(
          kw("BEGIN"),
          optional(kw("DISTRIBUTED")),
          choice(kw("TRAN"), kw("TRANSACTION")),
          optional($._transaction_name),
          optional(seq(kw("WITH"), kw("MARK"), optional($.string_lit))),
        ),
        seq(
          choice(kw("COMMIT"), kw("ROLLBACK")),
          optional(choice(kw("WORK"), seq(choice(kw("TRAN"), kw("TRANSACTION")), optional($._transaction_name)))),
          optional(seq(kw("WITH"), $.parenthesized_expression)),
        ),
        seq(kw("SAVE"), choice(kw("TRAN"), kw("TRANSACTION")), $._transaction_name),
      ),

    // Optional, so no keyword: `GO` on the next line ends the batch.
    _transaction_name: ($) => field("name", choice(alias($._name, $.id_), $.LOCAL_ID_)),

    execute_statement: ($) => prec.left(seq($.execute, $.execute_body, optional($._semicolon))),

    execute: (_) => /EXEC(UTE)?/i,

    execute_body: ($) =>
      choice(
        // `WITH` after a call is its option list: a `WITH` query follows a semicolon.
        prec.right(
          seq(
            optional(seq(field("return_status", $.LOCAL_ID_), "=")),
            choice($.func_proc_name_server_database_schema, $.execute_var_string),
            optional($.execute_statement_arg),
            optional(seq(kw("WITH"), commaSep1($.execute_option))),
          ),
        ),
        prec.right(
          seq(
            parens(
              $.execute_var_string,
              // The parameters of a pass-through command: `EXEC ('... ?', 1) AT server`.
              repeat(seq(",", choice($.execute_var_string, $._pass_through_argument))),
            ),
            optional(seq($.as, choice(kw("LOGIN"), kw("USER")), "=", $.string_lit)),
            optional(seq(kw("AT"), field("linkedServer", $.id_))),
          ),
        ),
      ),

    // A string or a variable alone is an `execute_var_string`. ~keep
    _pass_through_argument: ($) =>
      choice(
        seq(alias($._number_constant, $.constant), optional($.OUTPUT)),
        seq($.LOCAL_ID_, $.OUTPUT),
        $.null_,
        $.default,
      ),

    _number_constant: ($) => choice($.binary, seq(optional("-"), choice($.decimal_, $.float_, $.real_))),

    execute_option: ($) =>
      choice(
        kw("RECOMPILE"),
        seq(kw("RESULT"), kw("SETS"), choice(kw("NONE"), kw("UNDEFINED"), $.parenthesized_expression)),
      ),

    execute_var_string: ($) =>
      prec.left(seq(choice($.LOCAL_ID_, $.string_lit), repeat(seq($.PLUS, choice($.LOCAL_ID_, $.string_lit))))),

    PLUS: (_) => "+",

    string_lit: (_) => token(tokens.STRING),

    ...ddl,
    ...dml,
    ...query,
    ...expressions,
    ...statements,
    ...server.rules,

    //
    // Names
    //

    // A sqlcmd line command. sqlcmd reads it before the server sees the script. ~keep
    sqlcmd_command: (_) =>
      /:([Rr]|[Ss][Ee][Tt][Vv][Aa][Rr]|[Cc][Oo][Nn][Nn][Ee][Cc][Tt]|[Oo][Nn]|[Oo][Uu][Tt]|[Ee][Xx][Ii][Tt]|[Qq][Uu][Ii][Tt])([ \t][^\r\n]*)?/,

    // `$(Name)`, which sqlcmd substitutes.
    sqlcmd_variable: (_) => /\$\([A-Za-z_][A-Za-z0-9_]*\)/,

    // `<name, type, value>`, which SSMS replaces.
    template_parameter: (_) => token(tokens.TEMPLATE_PARAMETER),

    _identifier: (_) => token(tokens.ID),

    // Aliased to `id_` where a keyword cannot be a name. ~keep
    _name: ($) =>
      choice(
        $._identifier,
        $.sqlcmd_variable,
        $.template_parameter,
        seq("[", alias($._bracket_name, $.delimited_name), "]"),
        seq('"', alias($._quoted_name, $.delimited_name), '"'),
      ),

    id_: ($) => choice($._name, $.keyword),

    keyword: (_) => choice(...NAME_KEYWORDS.map((word) => kw(word))),

    integer: (_) => /[0-9]+/,

    table_alias: ($) => seq(optional($.as), alias($._name, $.id_)),

    _unkeyworded_column_alias: ($) => choice(alias($._name, $.id_), $.string_lit),
  },
});
