const { kw, commaSep1, parens } = require("./utils.js");

const any = (...words) => choice(...words.map((word) => kw(word)));
const words = (...list) => seq(...list.map((word) => kw(word)));

module.exports = {
  block_statement: ($) => seq(kw("BEGIN"), repeat($.sql_clauses), kw("END")),

  try_statement: ($) =>
    seq(
      words("BEGIN", "TRY"),
      repeat($.sql_clauses),
      words("END", "TRY"),
      optional(";"),
      words("BEGIN", "CATCH"),
      repeat($.sql_clauses),
      words("END", "CATCH"),
    ),

  if_statement: ($) =>
    prec.right(
      seq(
        kw("IF"),
        field("condition", $.search_condition),
        field("consequence", $.sql_clauses),
        optional(seq(kw("ELSE"), field("alternative", $.sql_clauses))),
      ),
    ),

  while_statement: ($) => seq(kw("WHILE"), field("condition", $.search_condition), field("body", $.sql_clauses)),

  break_statement: (_) => kw("BREAK"),
  continue_statement: (_) => kw("CONTINUE"),
  return_statement: ($) => prec.right(seq(kw("RETURN"), optional($.expression))),
  goto_statement: ($) => seq(kw("GOTO"), field("label", $.id_)),
  label_statement: ($) => seq(field("label", alias($._name, $.id_)), token.immediate(":")),
  waitfor_statement: ($) => seq(kw("WAITFOR"), any("DELAY", "TIME"), $.expression),
  print_statement: ($) => seq(kw("PRINT"), $.expression),

  raiserror_statement: ($) =>
    prec.right(
      seq(
        kw("RAISERROR"),
        parens(commaSep1($.expression)),
        optional(seq(kw("WITH"), commaSep1(any("LOG", "NOWAIT", "SETERROR")))),
      ),
    ),

  throw_statement: ($) =>
    prec.right(seq(kw("THROW"), optional(seq($.expression, ",", $.expression, ",", $.expression)))),

  declare_statement: ($) =>
    prec.right(seq(kw("DECLARE"), choice(commaSep1($.variable_declaration), $.cursor_declaration))),

  variable_declaration: ($) =>
    seq(
      field("name", $.LOCAL_ID_),
      optional($.as),
      choice(
        seq(field("type", $.type_name), optional(seq("=", field("value", $.expression)))),
        field("type", $.table_type),
      ),
    ),

  cursor_declaration: ($) => seq(field("name", $.id_), repeat($.cursor_option), kw("CURSOR"), $._cursor_body),

  _cursor_body: ($) => seq(repeat($.cursor_option), kw("FOR"), $.select_statement_standalone),

  cursor_option: (_) =>
    any(
      "LOCAL",
      "GLOBAL",
      "FORWARD_ONLY",
      "SCROLL",
      "STATIC",
      "KEYSET",
      "DYNAMIC",
      "FAST_FORWARD",
      "READ_ONLY",
      "SCROLL_LOCKS",
      "OPTIMISTIC",
      "TYPE_WARNING",
      "INSENSITIVE",
    ),

  _cursor_name: ($) => seq(optional(kw("GLOBAL")), field("cursor", choice($.id_, $.LOCAL_ID_))),

  cursor_statement: ($) => seq(any("OPEN", "CLOSE", "DEALLOCATE"), $._cursor_name),

  fetch_statement: ($) =>
    prec.right(
      seq(
        kw("FETCH"),
        optional(
          seq(
            optional(choice(any("NEXT", "PRIOR", "FIRST", "LAST"), seq(any("ABSOLUTE", "RELATIVE"), $.expression))),
            kw("FROM"),
          ),
        ),
        $._cursor_name,
        optional(seq(kw("INTO"), commaSep1($.LOCAL_ID_))),
      ),
    ),

  set_statement: ($) =>
    seq(
      kw("SET"),
      choice(
        seq(
          field("variable", $.LOCAL_ID_),
          choice(
            seq(choice("=", $.assignment_operator), field("value", $.expression)),
            seq("=", kw("CURSOR"), $._cursor_body),
          ),
        ),
        seq(words("TRANSACTION", "ISOLATION", "LEVEL"), $.isolation_level),
        seq(
          commaSep1(field("option", choice($.id_, alias(kw("IDENTITY_INSERT"), $.id_), $.statistics_option))),
          optional(field("table", $.object_name)),
          field("value", choice(any("ON", "OFF"), $.expression)),
        ),
      ),
    ),

  statistics_option: (_) => seq(kw("STATISTICS"), any("IO", "TIME", "XML", "PROFILE")),

  isolation_level: (_) =>
    choice(
      seq(kw("READ"), any("UNCOMMITTED", "COMMITTED")),
      words("REPEATABLE", "READ"),
      kw("SNAPSHOT"),
      kw("SERIALIZABLE"),
    ),

  merge_statement: ($) =>
    prec.right(
      seq(
        optional($.with_clause),
        kw("MERGE"),
        optional($.top_clause),
        optional(kw("INTO")),
        field("table", $._target),
        optional($.table_hints),
        optional($.table_alias),
        kw("USING"),
        field("source", $.table_source),
        kw("ON"),
        $.search_condition,
        repeat1($.merge_when),
        optional($.output_clause),
        optional($.option_clause),
      ),
    ),

  merge_when: ($) =>
    seq(
      kw("WHEN"),
      optional(kw("NOT")),
      kw("MATCHED"),
      optional(seq(kw("BY"), any("TARGET", "SOURCE"))),
      optional(seq(kw("AND"), $.search_condition)),
      kw("THEN"),
      choice(
        seq(kw("UPDATE"), kw("SET"), commaSep1($.update_elem)),
        kw("DELETE"),
        seq(
          kw("INSERT"),
          optional(alias($._insert_columns, $.column_list)),
          choice($.values_clause, seq($.default, kw("VALUES"))),
        ),
      ),
    ),

  truncate_statement: ($) =>
    prec.right(seq(words("TRUNCATE", "TABLE"), field("table", $.object_name), optional($._with_options))),

  _with_options: ($) => seq(kw("WITH"), $.parenthesized_expression),

  create_index: ($) =>
    prec.right(
      seq(
        kw("CREATE"),
        optional(kw("UNIQUE")),
        optional(any("CLUSTERED", "NONCLUSTERED")),
        optional(choice(kw("COLUMNSTORE"), seq(optional(kw("PRIMARY")), kw("XML")), kw("SPATIAL"))),
        kw("INDEX"),
        field("name", $.id_),
        kw("ON"),
        field("table", $.object_name),
        optional($.column_list),
        optional(
          seq(
            words("USING", "XML", "INDEX"),
            field("primary", $.id_),
            optional(seq(kw("FOR"), any("PATH", "VALUE", "PROPERTY"))),
          ),
        ),
        optional(seq(kw("INCLUDE"), alias($.column_list, $.include_list))),
        optional($.where_clause),
        optional($._with_options),
        optional(seq(kw("ON"), $._storage)),
      ),
    ),

  alter_index: ($) =>
    prec.right(
      seq(
        words("ALTER", "INDEX"),
        field("name", choice($.id_, alias(kw("ALL"), $.id_))),
        kw("ON"),
        field("table", $.object_name),
        any("REBUILD", "REORGANIZE", "DISABLE", "SET", "RESUME", "PAUSE", "ABORT"),
        optional(seq(kw("PARTITION"), "=", choice($.integer, kw("ALL")))),
        optional(choice($._with_options, $.parenthesized_expression)),
      ),
    ),

  permission_statement: ($) =>
    prec.right(
      seq(
        any("GRANT", "DENY", "REVOKE"),
        optional(words("GRANT", "OPTION", "FOR")),
        commaSep1($.permission),
        optional(
          seq(
            kw("ON"),
            optional(seq(field("class", $._securable_class), "::")),
            field("securable", $.object_name),
            optional($.column_list),
          ),
        ),
        any("TO", "FROM"),
        commaSep1(field("principal", choice($.id_, alias(kw("PUBLIC"), $.id_)))),
        optional(words("WITH", "GRANT", "OPTION")),
        optional(kw("CASCADE")),
        optional(seq($.as, field("grantor", $.id_))),
      ),
    ),

  permission: ($) =>
    prec.right(
      seq(
        repeat1(
          choice(
            alias($._name, $.id_),
            any(
              "SELECT",
              "KEY",
              "INSERT",
              "UPDATE",
              "DELETE",
              "EXECUTE",
              "EXEC",
              "ALTER",
              "CREATE",
              "REFERENCES",
              "VIEW",
              "DATABASE",
              "ANY",
              "ALL",
              "TABLE",
              "PROCEDURE",
              "FUNCTION",
              "SCHEMA",
              "BACKUP",
              "SHUTDOWN",
            ),
          ),
        ),
        optional($.column_list),
      ),
    ),

  create_schema: ($) =>
    prec.right(
      seq(words("CREATE", "SCHEMA"), field("name", $.id_), optional(seq(kw("AUTHORIZATION"), field("owner", $.id_)))),
    ),

  create_type: ($) =>
    prec.right(
      seq(
        words("CREATE", "TYPE"),
        field("name", $.object_name),
        choice(
          seq(kw("FROM"), $.type_name, optional(seq(optional(kw("NOT")), $.null_))),
          seq($.as, $.table_type, optional($._with_options)),
        ),
      ),
    ),

  create_synonym: ($) =>
    seq(words("CREATE", "SYNONYM"), field("name", $.object_name), kw("FOR"), field("target", $.object_name)),

  create_sequence: ($) =>
    prec.right(
      seq(
        any("CREATE", "ALTER"),
        kw("SEQUENCE"),
        field("name", $.object_name),
        optional(seq($.as, $.type_name)),
        repeat($.sequence_option),
      ),
    ),

  sequence_option: ($) =>
    choice(
      seq(any("START", "RESTART"), optional(seq(kw("WITH"), $.expression))),
      seq(words("INCREMENT", "BY"), $.expression),
      seq(any("MINVALUE", "MAXVALUE", "CACHE"), optional($.expression)),
      seq(kw("NO"), any("MINVALUE", "MAXVALUE", "CACHE", "CYCLE")),
      kw("CYCLE"),
    ),

  // Server, database and maintenance statements: the verb and the object are told apart, the options are not. ~keep
  create_principal: ($) =>
    prec.right(
      seq(
        any("CREATE", "ALTER"),
        choice(
          kw("LOGIN"),
          kw("USER"),
          kw("ROLE"),
          words("SERVER", "ROLE"),
          kw("CERTIFICATE"),
          kw("CREDENTIAL"),
          words("DATABASE", "SCOPED", "CREDENTIAL"),
          words("SYMMETRIC", "KEY"),
          words("EXTERNAL", "MODEL"),
        ),
        field("name", $.id_),
        repeat($.principal_option),
      ),
    ),

  // `CREATE MASTER KEY` has no name. ~keep
  master_key: ($) =>
    prec.right(
      seq(
        any("CREATE", "ALTER", "OPEN", "CLOSE"),
        words("MASTER", "KEY"),
        optional(seq(any("ENCRYPTION", "DECRYPTION"), words("BY", "PASSWORD"), "=", $.string_lit)),
      ),
    ),

  symmetric_key_statement: ($) =>
    prec.right(
      seq(
        any("OPEN", "CLOSE"),
        words("SYMMETRIC", "KEY"),
        field("name", $.id_),
        optional(
          seq(
            words("DECRYPTION", "BY"),
            any("CERTIFICATE", "PASSWORD"),
            choice(seq("=", $.string_lit), field("certificate", $.id_)),
          ),
        ),
      ),
    ),

  principal_option: ($) =>
    choice(
      seq(kw("ENCRYPTION"), kw("BY"), $.id_, optional(choice(seq("=", $.string_lit), $.id_))),
      seq(any("FOR", "FROM"), any("LOGIN", "CERTIFICATE"), $.id_),
      words("FROM", "WINDOWS"),
      words("WITHOUT", "LOGIN"),
      seq(kw("AUTHORIZATION"), $.id_),
      seq(any("ADD", "DROP"), kw("MEMBER"), $.id_),
      seq(
        kw("WITH"),
        commaSep1(
          seq(
            field("name", choice($.id_, alias(kw("IDENTITY"), $.id_))),
            "=",
            choice($.expression, alias(any("ON", "OFF"), $.id_)),
          ),
        ),
      ),
      any("ENABLE", "DISABLE"),
    ),

  database_statement: ($) =>
    prec.right(
      seq(
        any("CREATE", "ALTER"),
        kw("DATABASE"),
        field("database", choice($.id_, alias(kw("CURRENT"), $.id_))),
        optional(
          choice(
            seq(
              kw("SET"),
              commaSep1($.database_option),
              optional(
                seq(
                  kw("WITH"),
                  choice(
                    kw("NO_WAIT"),
                    seq(kw("ROLLBACK"), choice(kw("IMMEDIATE"), seq(kw("AFTER"), $.integer, optional(kw("SECONDS"))))),
                  ),
                ),
              ),
            ),
            seq(kw("COLLATE"), $.id_),
            $.file_change,
            seq(kw("MODIFY"), $.id_, choice($.parenthesized_expression, seq("=", $.expression))),
          ),
        ),
      ),
    ),

  database_option: ($) =>
    prec.right(
      seq(
        field("name", $.id_),
        optional(
          choice(
            any("ON", "OFF", "FULL", "SIMPLE"),
            seq("=", choice($.expression, alias(any("ON", "OFF", "FULL"), $.id_))),
            $.expression,
          ),
        ),
      ),
    ),

  dbcc_statement: ($) =>
    prec.right(
      seq(
        kw("DBCC"),
        field("command", $.id_),
        optional($.parenthesized_expression),
        optional(seq(kw("WITH"), commaSep1($.id_))),
      ),
    ),

  update_statistics: ($) =>
    prec.right(
      seq(
        words("UPDATE", "STATISTICS"),
        field("table", $.object_name),
        optional(choice(alias($._name, $.id_), $.parenthesized_expression)),
        optional(seq(kw("WITH"), commaSep1(seq($.id_, optional(seq($.integer, optional(any("PERCENT", "ROWS")))))))),
      ),
    ),

  backup_statement: ($) =>
    prec.right(
      seq(
        any("BACKUP", "RESTORE"),
        choice(
          seq(any("DATABASE", "LOG"), field("database", choice($.id_, $.LOCAL_ID_))),
          any("FILELISTONLY", "HEADERONLY", "VERIFYONLY", "LABELONLY"),
        ),
        optional(seq(any("TO", "FROM"), commaSep1($.backup_device))),
        optional(seq(kw("WITH"), commaSep1($.database_option))),
      ),
    ),

  backup_device: ($) =>
    choice($.id_, $.LOCAL_ID_, seq(any("DISK", "URL", "TAPE"), "=", choice($.string_lit, $.LOCAL_ID_))),

  create_partition_function: ($) =>
    seq(
      words("CREATE", "PARTITION", "FUNCTION"),
      field("name", $.id_),
      parens($.type_name),
      $.as,
      kw("RANGE"),
      optional(any("LEFT", "RIGHT")),
      words("FOR", "VALUES"),
      parens(optional($.expression_list_)),
    ),

  create_partition_scheme: ($) =>
    seq(
      words("CREATE", "PARTITION", "SCHEME"),
      field("name", $.id_),
      $.as,
      kw("PARTITION"),
      field("function", $.id_),
      optional(kw("ALL")),
      kw("TO"),
      parens(commaSep1($.id_)),
    ),

  security_policy: ($) =>
    prec.right(
      seq(
        any("CREATE", "ALTER"),
        words("SECURITY", "POLICY"),
        field("name", $.object_name),
        commaSep1($.security_predicate),
        optional($._with_options),
        optional(words("NOT", "FOR", "REPLICATION")),
      ),
    ),

  security_predicate: ($) =>
    prec.right(
      seq(
        any("ADD", "ALTER", "DROP"),
        any("FILTER", "BLOCK"),
        kw("PREDICATE"),
        optional($.function_call),
        kw("ON"),
        field("table", $.object_name),
        optional(seq(any("AFTER", "BEFORE"), any("INSERT", "UPDATE", "DELETE"))),
      ),
    ),

  create_statistics: ($) =>
    prec.right(
      seq(
        words("CREATE", "STATISTICS"),
        field("name", $.id_),
        kw("ON"),
        field("table", $.object_name),
        $.column_list,
        optional($.where_clause),
        optional(seq(kw("WITH"), commaSep1($.database_option))),
      ),
    ),

  create_fulltext: ($) =>
    prec.right(
      seq(
        words("CREATE", "FULLTEXT"),
        choice(
          seq(kw("CATALOG"), field("name", $.id_), optional(seq($.as, $.default))),
          seq(
            words("INDEX", "ON"),
            field("table", $.object_name),
            optional($.parenthesized_expression),
            words("KEY", "INDEX"),
            field("key", $.id_),
            optional(seq(kw("ON"), $.id_)),
            optional($._with_options),
          ),
        ),
      ),
    ),

  execute_as_statement: ($) =>
    prec.right(
      seq($.execute, $.as, choice(kw("CALLER"), seq(any("USER", "LOGIN"), "=", choice($.string_lit, $.LOCAL_ID_)))),
    ),

  authorization_statement: ($) =>
    seq(
      words("ALTER", "AUTHORIZATION", "ON"),
      optional(seq(field("class", $._securable_class), "::")),
      field("securable", $.object_name),
      kw("TO"),
      field("principal", $.id_),
    ),

  _securable_class: ($) =>
    choice(
      $.id_,
      alias(any("SCHEMA", "DATABASE"), $.id_),
      words("DATABASE", "SCOPED", "CREDENTIAL"),
      words("SYMMETRIC", "KEY"),
      words("EXTERNAL", "MODEL"),
    ),

  system_time: ($) =>
    seq(
      // One token: `FOR` alone would also start a `FOR XML` or `FOR JSON` clause. ~keep
      alias(token(prec(1, /[Ff][Oo][Rr]\s+[Ss][Yy][Ss][Tt][Ee][Mm]_[Tt][Ii][Mm][Ee]/)), "FOR SYSTEM_TIME"),
      choice(
        seq($.as, kw("OF"), $.expression),
        seq(kw("FROM"), $.expression, kw("TO"), $.expression),
        seq(kw("BETWEEN"), $.expression, kw("AND"), $.expression),
        seq(words("CONTAINED", "IN"), parens($.expression, ",", $.expression)),
        kw("ALL"),
      ),
    ),

  file_change: ($) =>
    choice(
      seq(
        kw("ADD"),
        choice(
          seq(kw("FILEGROUP"), $.id_, optional(seq(kw("CONTAINS"), $.id_))),
          seq(
            optional(kw("LOG")),
            kw("FILE"),
            $.parenthesized_expression,
            optional(seq(words("TO", "FILEGROUP"), $.id_)),
          ),
        ),
      ),
      seq(kw("REMOVE"), any("FILE", "FILEGROUP"), $.id_),
    ),

  create_xml_schema: ($) =>
    seq(
      choice(
        seq(words("CREATE", "XML", "SCHEMA", "COLLECTION"), field("name", $.object_name), $.as),
        seq(words("ALTER", "XML", "SCHEMA", "COLLECTION"), field("name", $.object_name), kw("ADD")),
      ),
      $.expression,
    ),

  simple_statement: ($) =>
    prec.right(
      choice(
        kw("CHECKPOINT"),
        seq(kw("RECONFIGURE"), optional(words("WITH", "OVERRIDE"))),
        seq(kw("KILL"), $.expression),
        kw("REVERT"),
        seq(kw("SETUSER"), optional($.string_lit)),
      ),
    ),

  bulk_insert: ($) =>
    prec.right(
      seq(words("BULK", "INSERT"), field("table", $.object_name), kw("FROM"), $.string_lit, optional($._with_options)),
    ),

  trigger_toggle: ($) =>
    seq(
      any("ENABLE", "DISABLE"),
      kw("TRIGGER"),
      choice(commaSep1($.object_name), kw("ALL")),
      kw("ON"),
      choice($.object_name, kw("DATABASE"), words("ALL", "SERVER")),
    ),

  //
  // Query clauses
  //

  for_clause: ($) =>
    prec.right(
      choice(
        words("FOR", "BROWSE"),
        words("FOR", "READ", "ONLY"),
        seq(words("FOR", "UPDATE"), optional(seq(kw("OF"), commaSep1($.full_column_name)))),
        seq(
          kw("FOR"),
          any("XML", "JSON"),
          any("RAW", "AUTO", "EXPLICIT", "PATH"),
          optional(parens($.string_lit)),
          repeat(seq(",", $.for_option)),
        ),
      ),
    ),

  for_option: ($) =>
    prec.right(
      choice(
        seq(kw("ROOT"), optional(parens($.string_lit))),
        seq(kw("ELEMENTS"), optional(any("XSINIL", "ABSENT"))),
        words("BINARY", "BASE64"),
        kw("TYPE"),
        kw("INCLUDE_NULL_VALUES"),
        kw("WITHOUT_ARRAY_WRAPPER"),
        kw("XMLDATA"),
        seq(kw("XMLSCHEMA"), optional(parens($.string_lit))),
      ),
    ),

  pivot_clause: ($) =>
    seq(
      kw("PIVOT"),
      parens($.function_call, kw("FOR"), field("column", $.full_column_name), kw("IN"), parens(commaSep1($.id_))),
      $.table_alias,
    ),

  unpivot_clause: ($) =>
    seq(
      kw("UNPIVOT"),
      parens(field("value", $.id_), kw("FOR"), field("column", $.id_), kw("IN"), parens(commaSep1($.full_column_name))),
      $.table_alias,
    ),

  table_sample: ($) =>
    prec.right(
      seq(
        kw("TABLESAMPLE"),
        optional(kw("SYSTEM")),
        parens($.expression, optional(any("PERCENT", "ROWS"))),
        optional(seq(kw("REPEATABLE"), parens($.expression))),
      ),
    ),

  window_clause: ($) => seq(kw("WINDOW"), commaSep1($.window_definition)),

  window_definition: ($) => seq(field("name", $.id_), $.as, $.window_specification),

  window_specification: ($) =>
    parens(
      optional(field("base", $.id_)),
      optional($.partition_by_clause),
      optional($.order_by_clause),
      optional($.row_or_range_clause),
    ),

  openjson: ($) => prec.right(seq(kw("OPENJSON"), parens(commaSep1($.expression)), optional($.rowset_schema))),

  rowset_schema: ($) => seq(kw("WITH"), parens(commaSep1($.rowset_column))),

  rowset_column: ($) =>
    seq(
      field("name", $.id_),
      field("type", $.type_name),
      optional(field("path", $.string_lit)),
      optional(seq($.as, kw("JSON"))),
    ),
};
