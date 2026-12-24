const { parens } = require("./utils.js");

// Keywords use the same pattern as the other rules of this grammar, so each word stays one token. ~keep
const kw = (word) => alias(new RegExp(word, "i"), word);
const commaSep1 = (rule) => seq(rule, repeat(seq(",", rule)));
const ifExists = () => seq(kw("IF"), kw("EXISTS"));

module.exports = {
  insert_statement: ($) =>
    prec.right(
      seq(
        kw("INSERT"),
        optional(kw("INTO")),
        field("table", $._target),
        optional(alias($._insert_columns, $.column_list)),
        choice($.values_clause, $.query_expression, seq($.default, kw("VALUES")), $.execute_statement),
      ),
    ),

  _target: ($) => choice($.full_table_name, $.LOCAL_ID_),

  _insert_columns: ($) => parens(commaSep1($.full_column_name)),

  values_clause: ($) => prec.right(seq(kw("VALUES"), commaSep1($.row_value))),

  row_value: ($) => parens(commaSep1($.expression)),

  update_statement: ($) =>
    prec.right(
      seq(
        kw("UPDATE"),
        field("table", $._target),
        kw("SET"),
        commaSep1($.update_elem),
        optional(seq(kw("FROM"), $.table_sources)),
        optional($.where_clause),
      ),
    ),

  update_elem: ($) =>
    seq(
      field("target", choice($.full_column_name, $.LOCAL_ID_)),
      choice("=", $.assignment_operator),
      field("value", $.expression),
    ),

  where_clause: ($) => seq(kw("WHERE"), $.search_condition),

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
      seq($.expression, $.comparison_operator, $.expression),
      seq($.expression, kw("IS"), optional(kw("NOT")), $.null_),
      seq($.expression, optional(kw("NOT")), kw("IN"), choice($.subquery, parens(commaSep1($.expression)))),
      prec.right(
        seq($.expression, optional(kw("NOT")), kw("LIKE"), $.expression, optional(seq(kw("ESCAPE"), $.expression))),
      ),
      seq($.expression, optional(kw("NOT")), kw("BETWEEN"), $.expression, kw("AND"), $.expression),
      seq(kw("EXISTS"), $.subquery),
    ),

  comparison_operator: (_) => choice("=", "<>", "!=", "<", ">", "<=", ">=", "!<", "!>"),

  binary_expression: ($) =>
    choice(
      prec.left(2, seq($.expression, choice("*", "/", "%"), $.expression)),
      prec.left(1, seq($.expression, choice("+", "-", "&", "|", "^"), $.expression)),
    ),

  unary_expression: ($) => prec(3, seq(choice("-", "+", "~"), $.expression)),

  bracketed_expression: ($) => parens($.expression),

  subquery: ($) => parens($.query_expression),

  join_clause: ($) =>
    choice(
      seq(
        optional(choice(kw("INNER"), seq(choice(kw("LEFT"), kw("RIGHT"), kw("FULL")), optional(kw("OUTER"))))),
        kw("JOIN"),
        $.table_source_item,
        kw("ON"),
        $.search_condition,
      ),
      seq(kw("CROSS"), kw("JOIN"), $.table_source_item),
    ),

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
            ),
            optional(ifExists()),
            commaSep1($.object_name),
          ),
          seq(kw("INDEX"), optional(ifExists()), commaSep1($.drop_index)),
        ),
      ),
    ),

  drop_index: ($) =>
    choice(seq(field("name", $.id_), kw("ON"), field("table", $.object_name)), field("name", $.object_name)),

  alter_table: ($) =>
    prec.right(
      seq(
        kw("ALTER"),
        kw("TABLE"),
        field("name", $.object_name),
        choice($.add_clause, $.drop_clause, $.alter_column_clause, $.check_constraint_clause),
      ),
    ),

  add_clause: ($) => prec.right(seq(optional(seq(kw("WITH"), $._check_mode)), kw("ADD"), commaSep1($._table_element))),

  drop_clause: ($) => prec.right(seq(kw("DROP"), commaSep1($.drop_item))),

  drop_item: ($) => seq(optional(choice(kw("CONSTRAINT"), kw("COLUMN"))), optional(ifExists()), field("name", $.id_)),

  alter_column_clause: ($) => prec.right(seq(kw("ALTER"), kw("COLUMN"), $.column_definition)),

  check_constraint_clause: ($) =>
    seq(optional(seq(kw("WITH"), $._check_mode)), $._check_mode, kw("CONSTRAINT"), choice(kw("ALL"), commaSep1($.id_))),

  _check_mode: (_) => choice(kw("CHECK"), kw("NOCHECK")),
};
