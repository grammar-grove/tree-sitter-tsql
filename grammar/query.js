const { kw, commaSep1, parens } = require("./utils.js");

module.exports = {
  select_statement_standalone: ($) => seq(optional($.with_clause), $.select_statement),

  with_clause: ($) => seq(kw("WITH"), commaSep1($.common_table_expression)),

  common_table_expression: ($) => seq(field("name", $.id_), optional($.column_list), $.as, parens($.query_expression)),

  select_statement: ($) =>
    prec.right(
      seq(
        $.query_expression,
        optional(seq($.order_by_clause, optional($.offset_clause))),
        optional($.for_clause),
        optional($.option_clause),
      ),
    ),

  offset_clause: ($) =>
    prec.right(
      seq(
        kw("OFFSET"),
        $.expression,
        choice(kw("ROW"), kw("ROWS")),
        optional(
          seq(kw("FETCH"), choice(kw("FIRST"), kw("NEXT")), $.expression, choice(kw("ROW"), kw("ROWS")), kw("ONLY")),
        ),
      ),
    ),

  option_clause: ($) => seq(kw("OPTION"), $.parenthesized_expression),

  query_expression: ($) =>
    choice(
      $.query_specification,
      parens($.query_expression),
      prec.left(
        1,
        seq($.query_expression, choice(seq(kw("UNION"), optional(kw("ALL"))), kw("EXCEPT")), $.query_expression),
      ),
      prec.left(2, seq($.query_expression, kw("INTERSECT"), $.query_expression)),
    ),

  query_specification: ($) =>
    prec.right(
      seq(
        $.select,
        optional(choice(kw("ALL"), kw("DISTINCT"))),
        optional($.top_clause),
        $.select_list,
        optional(seq(kw("INTO"), field("into", $.full_table_name))),
        optional(seq(kw("FROM"), $.table_sources)),
        optional($.where_clause),
        optional($.groupby),
        optional($.having_clause),
        optional($.window_clause),
      ),
    ),

  top_clause: ($) =>
    prec.right(
      seq(
        kw("TOP"),
        choice(alias($._top_count, $.expression), parens($.expression)),
        optional(kw("PERCENT")),
        optional(seq(kw("WITH"), kw("TIES"))),
      ),
    ),

  // Without parentheses `TOP` takes a constant or a variable only.
  _top_count: ($) => $.primitive_expression,

  select_list: ($) => commaSep1($.select_list_elem),

  select_list_elem: ($) =>
    choice($.asterisk, seq($.LOCAL_ID_, choice($.assignment_operator, "="), $.expression), $.expression_elem),

  asterisk: ($) => seq(optional(seq(optional(seq(field("schema", $.id_), ".")), field("table", $.id_), ".")), "*"),

  expression_elem: ($) =>
    prec.right(
      choice(
        seq(field("leftAlias", $.column_alias), "=", field("leftAssignment", $.expression)),
        seq(field("expressionAs", $.expression), optional($.as_column_alias)),
      ),
    ),

  as_column_alias: ($) => seq(optional($.as), alias($._unkeyworded_column_alias, $.column_alias)),

  column_alias: ($) => choice($.id_, $.string_lit),

  groupby: ($) =>
    prec.right(
      seq(
        $.groupby_,
        field("groupBys", commaSep1($.group_by_item)),
        optional(seq(kw("WITH"), choice(kw("ROLLUP"), kw("CUBE")))),
      ),
    ),

  groupby_: (_) => seq(kw("GROUP"), kw("BY")),

  group_by_item: ($) => choice($.expression, $.grouping_sets, seq("(", ")")),

  grouping_sets: ($) => seq(kw("GROUPING"), kw("SETS"), parens(commaSep1($.grouping_set))),

  grouping_set: ($) => choice($.expression, parens($.expression, repeat1(seq(",", $.expression))), seq("(", ")")),

  order_by_clause: ($) => seq(kw("ORDER"), kw("BY"), commaSep1($.order_by_expression)),

  order_by_expression: ($) =>
    seq(field("order_by", $.expression), optional(choice(field("ascending", $.asc_), field("descending", $.desc_)))),

  table_sources: ($) => prec.right(commaSep1($.table_source)),

  table_source: ($) =>
    prec.right(seq($.table_source_item, repeat(choice($.join_clause, $.pivot_clause, $.unpivot_clause)))),

  table_source_item: ($) =>
    prec.right(
      seq(
        choice($.full_table_name, $.LOCAL_ID_, $.subquery, $.function_call, $.derived_values, $.openjson),
        optional($.system_time),
        optional(seq($.table_alias, optional($.column_alias_list))),
        optional($.table_sample),
        optional($.table_hints),
      ),
    ),

  derived_values: ($) => parens($.values_clause),

  column_alias_list: ($) => parens(commaSep1(alias($._unkeyworded_column_alias, $.column_alias))),

  // Without `WITH`, the table hint words are told apart from the arguments of a table function. ~keep
  table_hints: ($) =>
    choice(
      seq(kw("WITH"), parens(commaSep1($.table_hint))),
      // `t (NOLOCK)` also reads as a call of `t`; the hint wins.
      prec.dynamic(1, parens(alias($._lock_hint, $.table_hint))),
    ),

  _lock_hint: (_) =>
    choice(
      kw("FORCESCAN"),
      kw("FORCESEEK"),
      kw("HOLDLOCK"),
      kw("NOEXPAND"),
      kw("NOLOCK"),
      kw("NOWAIT"),
      kw("PAGLOCK"),
      kw("READCOMMITTED"),
      kw("READCOMMITTEDLOCK"),
      kw("READPAST"),
      kw("READUNCOMMITTED"),
      kw("REPEATABLEREAD"),
      kw("ROWLOCK"),
      kw("SERIALIZABLE"),
      kw("SNAPSHOT"),
      kw("TABLOCK"),
      kw("TABLOCKX"),
      kw("UPDLOCK"),
      kw("XLOCK"),
    ),

  table_hint: ($) =>
    choice(
      $._lock_hint,
      seq(kw("INDEX"), choice(seq("=", $._index_value), parens(commaSep1($._index_value)))),
      seq(field("name", $.id_), optional($.parenthesized_expression)),
      seq(field("name", $.id_), "=", $.expression),
    ),

  _index_value: ($) => choice($.id_, $.integer),

  full_table_name: ($) =>
    prec.right(
      seq(
        optional(
          choice(
            seq(field("server", $.id_), ".", field("database", $.id_), ".", field("schema", $.id_), "."),
            seq(field("database", $.id_), ".", optional(field("schema", $.id_)), "."),
            seq(field("schema", $.id_), "."),
          ),
        ),
        field("table", $.id_),
      ),
    ),

  join_clause: ($) =>
    choice(
      seq(
        optional(
          seq(
            choice(kw("INNER"), seq(choice(kw("LEFT"), kw("RIGHT"), kw("FULL")), optional(kw("OUTER")))),
            optional(choice(kw("LOOP"), kw("HASH"), kw("MERGE"), kw("REMOTE"))),
          ),
        ),
        kw("JOIN"),
        $.table_source_item,
        kw("ON"),
        $.search_condition,
      ),
      seq(kw("CROSS"), kw("JOIN"), $.table_source_item),
      seq(choice(kw("CROSS"), kw("OUTER")), kw("APPLY"), $.table_source_item),
    ),
};
