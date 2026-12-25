const { kw, commaSep1, parens, phraseToken } = require("./utils.js");

const any = (...list) => choice(...list.map((word) => kw(word)));
const words = (...list) => seq(...list.map((word) => kw(word)));
const phrase = (text) => words(...text.split(" "));

// Objects whose definitions are told apart from each other but whose options are not parsed further. ~keep
const OBJECT_KINDS = [
  "AGGREGATE",
  "APPLICATION ROLE",
  "ASSEMBLY",
  "ASYMMETRIC KEY",
  "AVAILABILITY GROUP",
  "BROKER PRIORITY",
  "COLUMN ENCRYPTION KEY",
  "COLUMN MASTER KEY",
  "CONTRACT",
  "CRYPTOGRAPHIC PROVIDER",
  "DATABASE AUDIT SPECIFICATION",
  "DATABASE ENCRYPTION KEY",
  "DATABASE SCOPED CONFIGURATION",
  "ENDPOINT",
  "EVENT NOTIFICATION",
  "EVENT SESSION",
  "EXTERNAL DATA SOURCE",
  "EXTERNAL FILE FORMAT",
  "EXTERNAL LANGUAGE",
  "EXTERNAL LIBRARY",
  "EXTERNAL RESOURCE POOL",
  "EXTERNAL STREAM",
  "FULLTEXT STOPLIST",
  "MESSAGE TYPE",
  "QUEUE",
  "REMOTE SERVICE BINDING",
  "RESOURCE POOL",
  "ROUTE",
  "SEARCH PROPERTY LIST",
  "SERVER AUDIT",
  "SERVER AUDIT SPECIFICATION",
  "SERVICE",
  "SERVICE MASTER KEY",
  "SIGNATURE",
  "WORKLOAD CLASSIFIER",
  "WORKLOAD GROUP",
];

// Reserved words that appear among the options of an object. None of them starts a statement. ~keep
const OPTION_WORDS = [
  "ADD",
  "ALL",
  "AND",
  "ANY",
  "AS",
  "AUTHORIZATION",
  "BY",
  "COLLATE",
  "CONTAINS",
  "EXTERNAL",
  "CURRENT",
  "DATABASE",
  "DEFAULT",
  "FILE",
  "FOR",
  "FULL",
  "FROM",
  "JOIN",
  "KEY",
  "NOT",
  "NULL",
  "OF",
  "OFF",
  "ON",
  "PRIMARY",
  "SCHEMA",
  "STATISTICS",
  "TO",
  "USER",
  "WHERE",
  "WITH",
];

const rules = {
  // No precedence: see the conflict of `object_statement`. ~keep
  object_statement: ($) =>
    seq(
      choice(
        seq(any("CREATE", "ALTER"), field("kind", $.object_kind)),
        // `CREATE FULLTEXT INDEX` is read in full elsewhere.
        seq(kw("ALTER"), field("kind", alias($._fulltext_index, $.object_kind))),
        // `RECONFIGURE` is otherwise a statement of its own.
        seq(kw("ALTER"), field("kind", alias($._resource_governor, $.object_kind)), optional(kw("RECONFIGURE"))),
        seq(kw("ALTER"), field("kind", alias($._fulltext_catalog, $.object_kind))),
        // The options of a server configuration are not always `name =`. ~keep
        seq(kw("ALTER"), field("kind", alias($._server_configuration, $.object_kind)), kw("SET")),
        // `ADD` is also an option word: `ADD SIGNATURE` is read as the statement. ~keep
        prec.dynamic(1, seq(kw("ADD"), optional(kw("COUNTER")), field("kind", alias(kw("SIGNATURE"), $.object_kind)))),
      ),
      repeat($._object_clause),
    ),

  object_kind: (_) => choice(...OBJECT_KINDS.map((kind) => phrase(kind))),

  _fulltext_index: (_) => words("FULLTEXT", "INDEX"),

  _fulltext_catalog: (_) => words("FULLTEXT", "CATALOG"),

  _server_configuration: (_) => words("SERVER", "CONFIGURATION"),

  _resource_governor: (_) => words("RESOURCE", "GOVERNOR"),

  // The name of the object and its options. ~keep
  _object_clause: ($) =>
    choice(
      alias($._name, $.id_),
      $.string_lit,
      $.number,
      $.binary,
      $.LOCAL_ID_,
      $.parenthesized_expression,
      "=",
      ",",
      ".",
      "+",
      "-",
      ...OPTION_WORDS.map((word) => kw(word)),
      // `DROP (...)` of an audit specification; no `DROP` statement is followed by a parenthesis.
      seq(kw("DROP"), $.parenthesized_expression),
      phraseToken("AVAILABILITY GROUP"),
      seq(kw("SET"), choice($.parenthesized_expression, seq(alias($._name, $.id_), "="))),
      // One token up to the dot of `package.name`: `DROP EVENT SESSION` begins a statement. ~keep
      seq(
        alias(
          token(prec(1, /[Dd][Rr][Oo][Pp]\s+([Ee][Vv][Ee][Nn][Tt]|[Tt][Aa][Rr][Gg][Ee][Tt])\s+[A-Za-z0-9_\[\]]+\./)),
          "DROP EVENT",
        ),
        alias($._name, $.id_),
      ),
      words("GRANT", "CREATE", "ANY", "DATABASE"),
      words("DENY", "CREATE", "ANY", "DATABASE"),
    ),

  //
  // Service Broker
  //

  begin_dialog: ($) =>
    prec.right(
      seq(
        words("BEGIN", "DIALOG"),
        optional(kw("CONVERSATION")),
        field("handle", $.LOCAL_ID_),
        words("FROM", "SERVICE"),
        field("initiator", $.id_),
        words("TO", "SERVICE"),
        field("target", $.expression),
        optional(seq(",", $.expression)),
        optional(seq(words("ON", "CONTRACT"), field("contract", $.id_))),
        optional(seq(kw("WITH"), commaSep1($.database_option))),
      ),
    ),

  conversation_timer: ($) =>
    seq(words("BEGIN", "CONVERSATION", "TIMER"), parens($.expression), words("TIMEOUT"), "=", $.expression),

  send_statement: ($) =>
    prec.right(
      seq(
        words("SEND", "ON", "CONVERSATION"),
        choice($.LOCAL_ID_, parens(commaSep1($.LOCAL_ID_))),
        optional(seq(words("MESSAGE", "TYPE"), field("message_type", choice($.id_, $.LOCAL_ID_)))),
        optional(parens($.expression)),
      ),
    ),

  end_conversation: ($) =>
    prec.right(
      seq(
        words("END", "CONVERSATION"),
        $.expression,
        optional(
          seq(
            kw("WITH"),
            choice(kw("CLEANUP"), seq(words("ERROR"), "=", $.expression, kw("DESCRIPTION"), "=", $.expression)),
          ),
        ),
      ),
    ),

  move_conversation: ($) => seq(words("MOVE", "CONVERSATION"), $.expression, kw("TO"), $.expression),

  receive_statement: ($) =>
    prec.right(
      seq(
        kw("RECEIVE"),
        optional($.top_clause),
        $.select_list,
        kw("FROM"),
        field("queue", $.object_name),
        optional(seq(kw("INTO"), field("into", $._target))),
        optional($.where_clause),
      ),
    ),

  get_conversation_group: ($) => seq(words("GET", "CONVERSATION", "GROUP"), $.LOCAL_ID_, kw("FROM"), $.object_name),
};

const droppableKinds = () =>
  OBJECT_KINDS.concat(["DEFAULT", "EXTERNAL TABLE", "RULE", "XML SCHEMA COLLECTION"]).map((kind) => phrase(kind));

module.exports = { rules, droppableKinds };
