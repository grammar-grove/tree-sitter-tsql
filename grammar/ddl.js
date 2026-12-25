const { kw, commaSep1, parens } = require("./utils.js");
const tokens = require("./tokens.js");

// CREATE [OR ALTER] | ALTER. A module statement redefines the whole object either way. ~keep
const moduleVerb = ($) => choice(seq(kw("CREATE"), optional(seq(kw("OR"), kw("ALTER")))), kw("ALTER"));

module.exports = {
  create_table: ($) =>
    prec.right(
      seq(
        kw("CREATE"),
        optional(kw("EXTERNAL")),
        kw("TABLE"),
        field("name", $.object_name),
        choice(
          seq($.table_element_list, optional(seq(kw("AS"), choice(kw("NODE"), kw("EDGE"))))),
          seq(kw("AS"), choice(kw("NODE"), kw("EDGE"), kw("FILETABLE"))),
          // `CREATE TABLE AS SELECT` of Azure Synapse. ~keep
          seq(kw("WITH"), $.parenthesized_expression, kw("AS"), $.select_statement_standalone),
        ),
        repeat($.table_option),
      ),
    ),

  table_option: ($) =>
    choice(
      seq(choice(kw("ON"), kw("TEXTIMAGE_ON"), kw("FILESTREAM_ON")), $._storage),
      seq(kw("WITH"), $.parenthesized_expression),
    ),

  _storage: ($) => choice(seq($.id_, optional($.parenthesized_expression)), $.string_lit),

  object_name: ($) =>
    choice(
      seq(field("database", $.id_), ".", field("schema", $.id_), ".", field("name", $.id_)),
      seq(field("database", $.id_), ".", ".", field("name", $.id_)),
      seq(field("schema", $.id_), ".", field("name", $.id_)),
      field("name", $.id_),
    ),

  table_element_list: ($) => seq("(", commaSep1($._table_element), optional(","), ")"),

  _table_element: ($) => choice($.column_definition, $.table_constraint, $.index_definition, $.period_definition),

  column_definition: ($) =>
    seq(
      // PERIOD is not reserved in T-SQL, so it can also name a column. ~keep
      field("name", choice($.id_, alias(kw("PERIOD"), $.id_))),
      choice(field("type", $.type_name), seq(kw("AS"), field("computed", $.expression))),
      repeat($.column_option),
    ),

  type_name: ($) =>
    prec.right(
      seq(
        optional(seq(field("schema", $.id_), ".")),
        field("name", $.id_),
        optional(kw("PRECISION")),
        optional($.type_arguments),
      ),
    ),

  type_arguments: ($) => parens(commaSep1(repeat1(choice($.number, $.id_, ".")))),

  column_option: ($) =>
    prec.right(
      choice(
        $.null_,
        // A template that stands for a column option, such as `<nullability,, NULL>`.
        $.template_parameter,
        seq(kw("NOT"), choice($.null_, seq(kw("FOR"), kw("REPLICATION")))),
        seq(kw("COLLATE"), $.id_),
        seq(kw("IDENTITY"), optional($.parenthesized_expression)),
        kw("ROWGUIDCOL"),
        kw("SPARSE"),
        kw("FILESTREAM"),
        kw("PERSISTED"),
        kw("HIDDEN"),
        seq(choice(kw("MASKED"), kw("ENCRYPTED")), kw("WITH"), $.parenthesized_expression),
        seq(kw("GENERATED"), kw("ALWAYS"), kw("AS"), $.id_, choice(kw("START"), kw("END"))),
        seq(kw("CONSTRAINT"), field("constraint", $.id_)),
        seq($.default, $.expression, optional(seq(kw("WITH"), kw("VALUES")))),
        seq(
          $._key_kind,
          optional($._clustering),
          optional(kw("HASH")),
          optional($.column_list),
          repeat($.index_option),
        ),
        seq(optional(seq(kw("FOREIGN"), kw("KEY"), optional($.column_list))), $.references_clause),
        seq(kw("CHECK"), optional($._not_for_replication), $.parenthesized_expression),
        seq(
          kw("INDEX"),
          $.id_,
          optional($._clustering),
          optional(kw("HASH")),
          optional($.column_list),
          repeat($.index_option),
        ),
      ),
    ),

  _key_kind: ($) => choice(seq(kw("PRIMARY"), kw("KEY")), kw("UNIQUE")),
  _clustering: ($) => choice(kw("CLUSTERED"), kw("NONCLUSTERED")),
  _not_for_replication: ($) => seq(kw("NOT"), kw("FOR"), kw("REPLICATION")),

  index_option: ($) =>
    choice(
      seq(kw("WITH"), choice($.parenthesized_expression, seq(kw("FILLFACTOR"), "=", $.number))),
      seq(kw("ON"), $._storage),
    ),

  column_list: ($) => parens(commaSep1(seq(choice($.id_, $.pseudo_column), optional(choice($.asc_, $.desc_))))),

  references_clause: ($) =>
    prec.right(
      seq(kw("REFERENCES"), field("table", $.object_name), optional($.column_list), repeat($.referential_action)),
    ),

  referential_action: ($) =>
    seq(
      kw("ON"),
      choice(kw("DELETE"), kw("UPDATE")),
      choice(kw("CASCADE"), seq(kw("NO"), kw("ACTION")), seq(kw("SET"), choice($.null_, $.default))),
    ),

  table_constraint: ($) =>
    prec.right(
      seq(
        optional(seq(kw("CONSTRAINT"), field("name", $.id_))),
        choice(
          seq($._key_kind, optional($._clustering), optional(kw("HASH")), $.column_list, repeat($.index_option)),
          seq(kw("FOREIGN"), kw("KEY"), $.column_list, $.references_clause, optional($._not_for_replication)),
          seq(kw("CHECK"), optional($._not_for_replication), $.parenthesized_expression),
          seq($.default, $.expression, kw("FOR"), field("column", $.id_)),
        ),
      ),
    ),

  index_definition: ($) =>
    prec.right(
      seq(
        kw("INDEX"),
        field("name", $.id_),
        optional(kw("UNIQUE")),
        optional($._clustering),
        optional(kw("COLUMNSTORE")),
        optional(kw("HASH")),
        optional($.column_list),
        repeat($.index_option),
      ),
    ),

  period_definition: ($) => seq(kw("PERIOD"), kw("FOR"), kw("SYSTEM_TIME"), parens($.id_, ",", $.id_)),

  number: ($) => token(tokens.NUMBER),

  parenthesized_expression: ($) => $._group,

  // A module body runs to the end of its batch: only `GO` or the end of the file closes it. ~keep
  _view_body: ($) =>
    prec.right(seq($.select_statement_standalone, optional($._with_check_option), repeat($._semicolon))),
  // One token, so that `WITH` after a table, an alias or `GROUP BY` does not take it for a hint or `ROLLUP`. ~keep
  _with_check_option: (_) =>
    alias(token(prec(1, /[Ww][Ii][Tt][Hh]\s+[Cc][Hh][Ee][Cc][Kk]\s+[Oo][Pp][Tt][Ii][Oo][Nn]/)), "WITH CHECK OPTION"),
  _procedure_body: ($) =>
    prec.right(choice(seq($.external_name, repeat($._semicolon)), seq(repeat($._semicolon), repeat1($.sql_clauses)))),
  _function_body: ($) =>
    prec.right(
      choice(
        seq($.external_name, repeat($._semicolon)),
        seq($.block_statement, repeat($._semicolon)),
        seq(choice($.return_statement, alias($._return_query, $.return_statement)), repeat($._semicolon)),
      ),
    ),

  // An inline function may return its query without parentheses. In parentheses it reads both as this and as a
  // subquery: the subquery wins, so that an incremental parse cannot choose differently than a full one. ~keep
  _return_query: ($) => prec.dynamic(-1, seq(kw("RETURN"), $.select_statement_standalone)),

  external_name: ($) => seq(kw("EXTERNAL"), kw("NAME"), field("name", $.object_name)),

  create_view: ($) =>
    prec.right(
      seq(
        moduleVerb($),
        kw("VIEW"),
        field("name", $.object_name),
        optional($.column_list),
        optional($.module_options),
        kw("AS"),
        field("body", alias($._view_body, $.body)),
      ),
    ),

  create_procedure: ($) =>
    prec.right(
      seq(
        moduleVerb($),
        choice(kw("PROCEDURE"), kw("PROC")),
        field("name", $.object_name),
        optional(seq(";", $.number)),
        optional(choice(commaSep1($.parameter), parens(optional(commaSep1($.parameter))))),
        optional($.module_options),
        optional(seq(kw("FOR"), kw("REPLICATION"))),
        kw("AS"),
        field("body", alias($._procedure_body, $.body)),
      ),
    ),

  create_function: ($) =>
    prec.right(
      seq(
        moduleVerb($),
        kw("FUNCTION"),
        field("name", $.object_name),
        parens(optional(commaSep1($.parameter))),
        kw("RETURNS"),
        field("return_type", choice($.type_name, $.table_type)),
        optional($.module_options),
        optional(kw("AS")),
        field("body", alias($._function_body, $.body)),
      ),
    ),

  create_trigger: ($) =>
    prec.right(
      seq(
        moduleVerb($),
        kw("TRIGGER"),
        field("name", $.object_name),
        kw("ON"),
        choice(field("table", $.object_name), kw("DATABASE"), seq(kw("ALL"), kw("SERVER"))),
        optional($.module_options),
        choice(kw("FOR"), kw("AFTER"), seq(kw("INSTEAD"), kw("OF"))),
        commaSep1(field("event", choice($.id_, alias(choice(kw("INSERT"), kw("UPDATE"), kw("DELETE")), $.id_)))),
        optional(seq(kw("NOT"), kw("FOR"), kw("REPLICATION"))),
        kw("AS"),
        field("body", alias($._procedure_body, $.body)),
      ),
    ),

  table_type: ($) => seq(optional(field("variable", $.LOCAL_ID_)), kw("TABLE"), optional($.table_element_list)),

  parameter: ($) =>
    prec.right(
      seq(
        field("name", $.LOCAL_ID_),
        optional(kw("AS")),
        field("type", choice($.type_name, alias($._cursor_type, $.type_name))),
        repeat($._parameter_option),
        optional(seq("=", field("default", $.expression), repeat($._parameter_option))),
      ),
    ),

  _cursor_type: ($) => field("name", alias(kw("CURSOR"), $.id_)),

  _parameter_option: ($) => choice(kw("VARYING"), $.null_, seq(kw("NOT"), $.null_), $.OUTPUT, kw("READONLY")),

  module_options: ($) => seq(kw("WITH"), commaSep1($.module_option)),

  module_option: ($) =>
    choice(
      seq($.execute, kw("AS"), choice($.id_, $.string_lit)),
      seq(kw("RETURNS"), $.null_, kw("ON"), $.null_, kw("INPUT")),
      seq(kw("CALLED"), kw("ON"), $.null_, kw("INPUT")),
      seq($.id_, optional(seq("=", choice($.id_, $.number)))),
    ),

  use_statement: ($) => seq(kw("USE"), field("database", $.id_)),

  // Last, so that every keyword above wins a tie against the identifier token. ~keep
  _group: ($) => seq("(", repeat($._loose_token), ")"),

  _loose_token: ($) =>
    choice(
      reserved("none", $._identifier),
      alias($.LOCAL_ID_, "local_id"),
      token(tokens.SQUARE_BRACKET_ID),
      token(tokens.QUOTED_ID),
      alias($.string_lit, "string"),
      token(tokens.NUMBER),
      token(tokens.OPERATOR),
      ",",
      ".",
      ";",
      $._group,
    ),
};
