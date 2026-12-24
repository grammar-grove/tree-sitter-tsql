const { kw, commaSep1, parens } = require("./utils.js");

// Reserved words that also name functions. ~keep
const RESERVED_FUNCTIONS = [
  "COALESCE",
  "CONTAINS",
  "FREETEXT",
  "IDENTITY",
  "LEFT",
  "NULLIF",
  "OPENDATASOURCE",
  "OPENQUERY",
  "OPENROWSET",
  "OPENXML",
  "RIGHT",
  "UPDATE",
];
// Reserved words that are values without parentheses. ~keep
const NILADIC = ["CURRENT_TIMESTAMP", "CURRENT_USER", "SESSION_USER", "SYSTEM_USER", "USER", "CURRENT_DATE"];

module.exports = {
  expression: ($) =>
    choice(
      $.primitive_expression,
      $.full_column_name,
      $.function_call,
      $.cast_expression,
      $.convert_expression,
      $.iif_expression,
      $.case_expression,
      $.odbc_function,
      $.next_value_expression,
      $.niladic_function,
      $.binary_expression,
      $.unary_expression,
      $.bracketed_expression,
      $.subquery,
      prec(4, seq($.expression, $.collation_)),
      prec(
        4,
        seq(
          $.expression,
          alias(token(prec(1, /[Aa][Tt]\s+[Tt][Ii][Mm][Ee]\s+[Zz][Oo][Nn][Ee]/)), "AT TIME ZONE"),
          $.expression,
        ),
      ),
    ),

  binary_expression: ($) =>
    choice(
      prec.left(2, seq($.expression, choice("*", "/", "%"), $.expression)),
      prec.left(1, seq($.expression, choice("+", "-", "&", "|", "^"), $.expression)),
    ),

  unary_expression: ($) => prec(3, seq(choice("-", "+", "~"), $.expression)),

  bracketed_expression: ($) => parens($.expression),

  subquery: ($) => parens($.query_expression, optional($.order_by_clause), optional($.for_clause)),

  collation_: ($) => seq(kw("COLLATE"), field("collation_name", $.id_)),

  full_column_name: ($) =>
    seq(
      optional(
        choice(
          seq(field("database", $.id_), ".", field("schema", $.id_), ".", field("table", $.id_), "."),
          seq(field("schema", $.id_), ".", field("table", $.id_), "."),
          seq(field("table", $.id_), choice(".", "::")),
        ),
      ),
      field("column", choice($.id_, $.pseudo_column)),
    ),

  pseudo_column: (_) => /\$[A-Za-z_]+/,

  function_call: ($) =>
    prec.right(
      seq(
        field("name", $._function_name),
        parens(
          optional(
            choice(alias("*", $.asterisk), seq(optional(choice(kw("ALL"), kw("DISTINCT"))), commaSep1($.expression))),
          ),
        ),
        optional(seq(kw("WITHIN"), kw("GROUP"), parens($.order_by_clause))),
        optional(seq(choice(kw("IGNORE"), kw("RESPECT")), kw("NULLS"))),
        optional($.over_clause),
      ),
    ),

  _function_name: ($) =>
    choice(
      $.object_name,
      alias($._reserved_function, $.object_name),
      // Methods and static methods of a type, and `$PARTITION.function`.
      $.method_name,
    ),

  _reserved_function: ($) => field("name", alias($._reserved_function_word, $.id_)),

  _reserved_function_word: (_) => choice(...RESERVED_FUNCTIONS.map((word) => kw(word))),

  method_name: ($) =>
    seq(
      choice(
        seq(field("type", $.id_), "::"),
        seq(optional(seq(field("database", $.id_), ".")), field("type", $.pseudo_column), "."),
      ),
      field("name", $.id_),
    ),

  cast_expression: ($) =>
    seq(
      choice(kw("CAST"), kw("TRY_CAST"), kw("PARSE"), kw("TRY_PARSE")),
      parens($.expression, $.as, field("type", $.type_name), optional(seq(kw("USING"), $.expression))),
    ),

  convert_expression: ($) =>
    seq(
      choice(kw("CONVERT"), kw("TRY_CONVERT")),
      parens(field("type", $.type_name), ",", $.expression, optional(seq(",", field("style", $.expression)))),
    ),

  iif_expression: ($) => seq(kw("IIF"), parens($.search_condition, ",", $.expression, ",", $.expression)),

  case_expression: ($) =>
    seq(
      kw("CASE"),
      choice(repeat1($.searched_when), seq(field("input", $.expression), repeat1($.simple_when))),
      optional(seq(kw("ELSE"), field("else", $.expression))),
      kw("END"),
    ),

  searched_when: ($) =>
    seq(kw("WHEN"), field("condition", $.search_condition), kw("THEN"), field("result", $.expression)),

  simple_when: ($) => seq(kw("WHEN"), field("value", $.expression), kw("THEN"), field("result", $.expression)),

  next_value_expression: ($) =>
    prec.right(seq(kw("NEXT"), kw("VALUE"), kw("FOR"), $.object_name, optional($.over_clause))),

  odbc_function: ($) => seq("{", kw("FN"), choice($.function_call, $.niladic_function), "}"),

  niladic_function: (_) => prec.right(seq(choice(...NILADIC.map((word) => kw(word))), optional(seq("(", ")")))),

  over_clause: ($) =>
    seq(
      kw("OVER"),
      choice(
        field("window", $.id_),
        parens(
          optional(field("base", $.id_)),
          optional($.partition_by_clause),
          optional($.order_by_clause),
          optional($.row_or_range_clause),
        ),
      ),
    ),

  partition_by_clause: ($) => seq(kw("PARTITION"), kw("BY"), $.expression_list_),

  expression_list_: ($) => prec.left(commaSep1($.expression)),

  row_or_range_clause: ($) => seq(choice(kw("ROWS"), kw("RANGE")), $.window_frame_extent),

  window_frame_extent: ($) =>
    choice($.window_frame_preceding, seq(kw("BETWEEN"), $.window_frame_bound, kw("AND"), $.window_frame_bound)),

  window_frame_bound: ($) => choice($.window_frame_preceding, $.window_frame_following),

  window_frame_following: ($) => seq(choice(kw("UNBOUNDED"), $.decimal_), kw("FOLLOWING")),

  window_frame_preceding: ($) =>
    choice(seq(choice(kw("UNBOUNDED"), $.decimal_), kw("PRECEDING")), seq(kw("CURRENT"), kw("ROW"))),

  primitive_expression: ($) => choice($.default, $.null_, $.LOCAL_ID_, $.primitive_constant),

  primitive_constant: ($) => choice($.string_lit, $.binary, $.real_, $.decimal_, $.float_, $.money_, $.parameter_),

  binary: (_) => /0x[0-9A-Fa-f]*/,

  money_: ($) => seq(field("dollar", "$"), optional(choice("-", "+")), choice($.decimal_, $.real_, $.float_)),

  parameter_: (_) => "?",

  real_: (_) => /([0-9]+(\.[0-9]*)?|\.[0-9]+)[Ee][+-]?[0-9]+/,
  float_: (_) => /[0-9]+\.[0-9]*|\.[0-9]+/,
  decimal_: (_) => /[0-9]+/,
};
