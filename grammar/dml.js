const { kw, commaSep1, parens } = require("./utils.js");

const { droppableKinds } = require("./server.js");

const words = (...list) => seq(...list.map((word) => kw(word)));

module.exports = {
  dml_clause: ($) =>
    choice(
      $.select_statement_standalone,
      $.insert_statement,
      $.update_statement,
      $.delete_statement,
      $.merge_statement,
    ),

  insert_statement: ($) =>
    prec.right(
      seq(
        optional($.with_clause),
        kw("INSERT"),
        optional($.top_clause),
        optional(kw("INTO")),
        field("table", $._target),
        optional($.table_hints),
        optional(alias($._insert_columns, $.column_list)),
        optional($.output_clause),
        choice(
          $.values_clause,
          seq($.query_expression, optional(seq($.order_by_clause, optional($.offset_clause))), optional($.for_clause)),
          seq($.default, kw("VALUES")),
          $.execute_statement,
        ),
        optional($.option_clause),
      ),
    ),

  _target: ($) => choice($.full_table_name, $.LOCAL_ID_, alias($._rowset_call, $.function_call)),

  // A linked server rowset that is written to. ~keep
  _rowset_call: ($) => seq(field("name", alias($._rowset_word, $.object_name)), parens(commaSep1($.expression))),

  _rowset_word: ($) => field("name", alias(choice(kw("OPENQUERY"), kw("OPENROWSET")), $.id_)),

  // A four-part name whose server is an ad hoc data source; both middle parts may be left out. ~keep
  _datasource_call: ($) =>
    seq(field("name", alias($._datasource_word, $.object_name)), parens(commaSep1($.expression))),

  _datasource_word: ($) => field("name", alias(kw("OPENDATASOURCE"), $.id_)),

  _datasource_prefix: ($) =>
    seq(
      field("server", alias($._datasource_call, $.function_call)),
      ".",
      optional(field("database", $.id_)),
      ".",
      optional(field("schema", $.id_)),
      ".",
    ),

  _insert_columns: ($) => parens(commaSep1($.full_column_name)),

  values_clause: ($) => prec.right(seq(kw("VALUES"), commaSep1($.row_value))),

  row_value: ($) => parens(commaSep1($.expression)),

  update_statement: ($) =>
    prec.right(
      seq(
        optional($.with_clause),
        kw("UPDATE"),
        optional($.top_clause),
        field("table", $._target),
        optional($.table_hints),
        kw("SET"),
        commaSep1($.update_elem),
        optional($.output_clause),
        optional(seq(kw("FROM"), $.table_sources)),
        optional($.where_clause),
        optional($.option_clause),
      ),
    ),

  delete_statement: ($) =>
    prec.right(
      seq(
        optional($.with_clause),
        kw("DELETE"),
        optional($.top_clause),
        optional(kw("FROM")),
        field("table", $._target),
        optional($.table_hints),
        optional($.output_clause),
        optional(seq(kw("FROM"), $.table_sources)),
        optional($.where_clause),
        optional($.option_clause),
      ),
    ),

  output_clause: ($) =>
    prec.right(
      seq(
        kw("OUTPUT"),
        $.select_list,
        optional(seq(kw("INTO"), field("into", $._target), optional(alias($._insert_columns, $.column_list)))),
      ),
    ),

  update_elem: ($) =>
    choice(
      seq(
        optional(seq(field("variable", $.LOCAL_ID_), "=")),
        field("target", choice($.full_column_name, $.LOCAL_ID_)),
        choice("=", $.assignment_operator),
        field("value", $.expression),
      ),
      // A mutator method, such as `column.modify(...)`.
      $.function_call,
    ),

  assignment_operator: (_) => choice("+=", "-=", "*=", "/=", "%=", "&=", "^=", "|=", "||="),

  where_clause: ($) =>
    seq(
      kw("WHERE"),
      choice(
        $.search_condition,
        seq(kw("CURRENT"), kw("OF"), optional(kw("GLOBAL")), field("cursor", choice($.id_, $.LOCAL_ID_))),
      ),
    ),

  having_clause: ($) => seq(kw("HAVING"), $.search_condition),

  search_condition: ($) =>
    choice(
      $.predicate,
      prec(3, seq(kw("NOT"), $.search_condition)),
      prec.left(2, seq($.search_condition, kw("AND"), $.search_condition)),
      prec.left(1, seq($.search_condition, kw("OR"), $.search_condition)),
      parens($.search_condition),
    ),

  predicate: ($) =>
    choice(
      seq(
        $.expression,
        $.comparison_operator,
        choice($.expression, seq(choice(kw("ALL"), kw("ANY"), kw("SOME")), $.subquery)),
      ),
      seq($.expression, kw("IS"), optional(kw("NOT")), $.null_),
      seq($.expression, kw("IS"), optional(kw("NOT")), kw("DISTINCT"), kw("FROM"), $.expression),
      seq($.expression, optional(kw("NOT")), kw("IN"), choice($.subquery, parens(commaSep1($.expression)))),
      prec.right(
        seq($.expression, optional(kw("NOT")), kw("LIKE"), $.expression, optional(seq(kw("ESCAPE"), $.expression))),
      ),
      seq($.expression, optional(kw("NOT")), kw("BETWEEN"), $.expression, kw("AND"), $.expression),
      seq(kw("EXISTS"), $.subquery),
      // A graph pattern is kept as tokens.
      seq(kw("MATCH"), alias($.parenthesized_expression, $.match_pattern)),
      seq(kw("REGEXP_LIKE"), parens(commaSep1($.expression))),
      // Full-text predicates and `UPDATE(column)` in a trigger are true or false by themselves.
      seq(
        choice(kw("CONTAINS"), kw("FREETEXT"), kw("UPDATE")),
        parens(commaSep1(choice($.expression, "*", $.language_term))),
      ),
      // A full-text search over several columns. ~keep
      seq(
        choice(kw("CONTAINS"), kw("FREETEXT")),
        parens(alias($._search_columns, $.column_list), ",", commaSep1(choice($.expression, $.language_term))),
      ),
    ),

  _search_columns: ($) => parens($.full_column_name, repeat1(seq(",", $.full_column_name))),

  // The two characters of an operator may stand apart, as in `> =`. ~keep
  comparison_operator: (_) =>
    choice("=", "<>", "!=", "<", ">", "<=", ">=", "!<", "!>", token(/<[ \t]+[>=]|>[ \t]+=|![ \t]+[=<>]/)),

  drop_statement: ($) =>
    prec.right(
      seq(
        kw("DROP"),
        choice(
          seq(
            choice(
              kw("TABLE"),
              kw("VIEW"),
              kw("PROCEDURE"),
              kw("PROC"),
              kw("FUNCTION"),
              kw("TRIGGER"),
              kw("SCHEMA"),
              kw("DATABASE"),
              kw("SEQUENCE"),
              kw("SYNONYM"),
              kw("TYPE"),
              kw("LOGIN"),
              kw("USER"),
              kw("ROLE"),
              kw("CERTIFICATE"),
              kw("CREDENTIAL"),
              words("DATABASE", "SCOPED", "CREDENTIAL"),
              words("SERVER", "ROLE"),
              kw("STATISTICS"),
              seq(kw("SECURITY"), kw("POLICY")),
              seq(kw("PARTITION"), choice(kw("FUNCTION"), kw("SCHEME"))),
              seq(kw("EXTERNAL"), kw("MODEL")),
              seq(kw("SYMMETRIC"), kw("KEY")),
              seq(kw("FULLTEXT"), kw("CATALOG")),
              ...droppableKinds(),
            ),
            optional($._if_exists),
            commaSep1($.object_name),
            optional(seq(kw("ON"), choice(kw("SERVER"), kw("DATABASE"), words("ALL", "SERVER")))),
            // The owner of an external library.
            optional(seq(kw("AUTHORIZATION"), field("owner", $.id_))),
          ),
          seq(kw("INDEX"), optional($._if_exists), commaSep1($.drop_index)),
          seq(words("FULLTEXT", "INDEX", "ON"), $.object_name),
        ),
      ),
    ),

  _if_exists: (_) => seq(kw("IF"), kw("EXISTS")),

  drop_index: ($) =>
    choice(seq(field("name", $.id_), kw("ON"), field("table", $.object_name)), field("name", $.object_name)),

  alter_table: ($) =>
    prec.right(
      seq(
        kw("ALTER"),
        kw("TABLE"),
        field("name", $.object_name),
        choice($.add_clause, $.drop_clause, $.alter_column_clause, $.check_constraint_clause, $.table_action),
      ),
    ),

  table_action: ($) =>
    prec.right(
      choice(
        seq(kw("SET"), $.parenthesized_expression),
        seq(kw("REBUILD"), optional(seq(kw("WITH"), $.parenthesized_expression))),
        seq(
          kw("SWITCH"),
          optional(seq(kw("PARTITION"), $.expression)),
          kw("TO"),
          $.object_name,
          optional(seq(kw("PARTITION"), $.expression)),
        ),
        seq(
          choice(kw("ENABLE"), kw("DISABLE")),
          choice(
            seq(kw("TRIGGER"), choice(kw("ALL"), commaSep1($.object_name))),
            seq(kw("CHANGE_TRACKING"), optional(seq(kw("WITH"), $.parenthesized_expression))),
          ),
        ),
      ),
    ),

  add_clause: ($) => prec.right(seq(optional(seq(kw("WITH"), $._check_mode)), kw("ADD"), commaSep1($._table_element))),

  drop_clause: ($) => prec.right(seq(kw("DROP"), commaSep1($.drop_item))),

  drop_item: ($) =>
    prec.right(
      choice(
        seq(
          optional(choice(kw("CONSTRAINT"), kw("COLUMN"))),
          optional($._if_exists),
          field("name", $.id_),
          optional(seq(kw("WITH"), $.parenthesized_expression)),
        ),
        words("PERIOD", "FOR", "SYSTEM_TIME"),
      ),
    ),

  alter_column_clause: ($) =>
    prec.right(
      seq(
        kw("ALTER"),
        kw("COLUMN"),
        choice(
          seq($.column_definition, optional(seq(kw("WITH"), $.parenthesized_expression))),
          seq(
            field("name", $.id_),
            choice(kw("ADD"), kw("DROP")),
            choice(
              kw("MASKED"),
              kw("ROWGUIDCOL"),
              kw("PERSISTED"),
              kw("SPARSE"),
              kw("HIDDEN"),
              seq(words("NOT", "FOR", "REPLICATION")),
            ),
            optional(seq(kw("WITH"), $.parenthesized_expression)),
          ),
        ),
      ),
    ),

  check_constraint_clause: ($) =>
    seq(optional(seq(kw("WITH"), $._check_mode)), $._check_mode, kw("CONSTRAINT"), choice(kw("ALL"), commaSep1($.id_))),

  _check_mode: (_) => choice(kw("CHECK"), kw("NOCHECK")),
};
