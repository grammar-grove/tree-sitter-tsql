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
];
// Reserved words that are values without parentheses. ~keep
const NILADIC = ["CURRENT_TIMESTAMP", "CURRENT_USER", "SESSION_USER", "SYSTEM_USER", "USER", "CURRENT_DATE"];

module.exports = {
  expression: ($) =>
    choice(
      $.primitive_expression,
      $.full_column_name,
      $.function_call,
      $.method_call,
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
      prec.left(1, seq($.expression, choice("+", "-", "&", "|", "^", "||", "<<", ">>"), $.expression)),
    ),

  unary_expression: ($) => prec(3, seq(choice("-", "+", "~"), $.expression)),

  bracketed_expression: ($) => parens($.expression),

  subquery: ($) =>
    parens($.query_expression, optional(seq($.order_by_clause, optional($.offset_clause))), optional($.for_clause)),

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
            choice(
              alias("*", $.asterisk),
              seq(
                optional(choice(kw("ALL"), kw("DISTINCT"))),
                commaSep1(choice($.expression, $.json_pair, $.language_term)),
                // `JSON_OBJECT`, `JSON_ARRAY` and their aggregates. ~keep
                optional($._aggregate_tail),
              ),
              $.null_clause,
              // `TRIM([LEADING | TRAILING | BOTH] [characters] FROM string)`. ~keep
              seq(
                optional(choice(kw("LEADING"), kw("TRAILING"), kw("BOTH"))),
                optional(field("characters", $.expression)),
                kw("FROM"),
                $.expression,
              ),
            ),
          ),
        ),
        optional($._call_suffix),
      ),
    ),

  // What may follow the arguments of a call. One hidden rule: a chain of optional parts in `function_call` itself
  // multiplies the parser states by their combinations. ~keep
  _call_suffix: ($) =>
    prec.right(
      choice(
        seq(
          kw("WITHIN"),
          kw("GROUP"),
          parens(choice($.order_by_clause, seq(kw("GRAPH"), kw("PATH")))),
          optional($._nulls_treatment),
          optional($.over_clause),
        ),
        seq($._nulls_treatment, optional($.over_clause)),
        $.over_clause,
      ),
    ),

  _nulls_treatment: (_) => seq(choice(kw("IGNORE"), kw("RESPECT")), kw("NULLS")),

  // The `LANGUAGE` of `CONTAINS` and `FREETEXT`. One token, so that `language` alone stays a name. ~keep
  language_term: (_) => token(prec(1, /[Ll][Aa][Nn][Gg][Uu][Aa][Gg][Ee][ \t]+([0-9]+|N?'[^'\r\n]*'|@[A-Za-z0-9_]+)/)),

  // The order and null handling of `JSON_ARRAYAGG` and the like. ~keep
  _aggregate_tail: ($) => choice(seq($.order_by_clause, optional($.null_clause)), $.null_clause),

  // The `key:value` argument of `JSON_OBJECT` and `JSON_OBJECTAGG`. ~keep
  json_pair: ($) => seq(field("key", $.expression), ":", field("value", $.expression)),

  null_clause: ($) => seq(choice($.null_, kw("ABSENT")), kw("ON"), $.null_),

  // A method or property of a value that is not a column: `@x.value(...)`, `(...).nodes(...)`. A method of a column
  // reads as a function name with a schema. ~keep
  method_call: ($) =>
    prec.right(
      5,
      seq(
        field(
          "object",
          choice(
            $.LOCAL_ID_,
            $.function_call,
            $.method_call,
            $.cast_expression,
            $.convert_expression,
            $.subquery,
            $.bracketed_expression,
          ),
        ),
        ".",
        field("name", $.id_),
        optional(parens(optional(commaSep1($.expression)))),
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
