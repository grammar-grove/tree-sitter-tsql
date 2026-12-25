# tree-sitter-tsql

[![CI](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for T-SQL, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [Crary-Systems/tree-sitter-tsql](https://github.com/Crary-Systems/tree-sitter-tsql) with its history.
Upstream changes are merged in by hand; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced
commit.

## Coverage

- Queries: `WITH`, `DISTINCT`, `TOP`, `SELECT ... INTO`, joins, `APPLY`, `PIVOT`, `UNPIVOT`, `TABLESAMPLE`, temporal
  `FOR SYSTEM_TIME`, table hints, grouping sets, set operators, named windows, `OFFSET`/`FETCH`, `FOR XML`/`JSON`.
- Changes: `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `TRUNCATE TABLE`, `BULK INSERT`.
- Procedural code: variables, `IF`, `WHILE`, blocks, `TRY ... CATCH`, cursors, labels, `PRINT`, `RAISERROR`, `THROW`,
  `WAITFOR`, transactions, `SET` options and `EXECUTE`.
- Definitions and administration: tables, indexes, views, procedures, functions, triggers, schemas, types, sequences,
  synonyms, partitioning, security policies, principals, permissions, databases, backup, `DBCC`.
- Server and database objects: endpoints, event sessions, assemblies, availability groups, audits, resource governor,
  external data, keys, Service Broker objects and conversations, and the like.
- sqlcmd: the `:setvar`, `:r`, `:connect`, `:on`, `:out`, `:exit` and `:quit` lines and `$(Name)` used as a name.

Every function call is a `function_call` with a `name` and its arguments, whether the function is built in or not. A
method of a value that is not a column (`@doc.value(...)`, `(...).nodes(...)`) is a `method_call`.
The reserved keywords of T-SQL are not accepted as unquoted names.

A view, procedure, function or trigger has a `body` node holding its statements, which runs to the next `GO` or the end
of the file, as the batch does in SQL Server. `GO` ends a batch only where nothing but comments or a `;` stands before it
on its line and nothing but a count, `;` and comments follows it. Block comments nest.

A `[...]` or `"..."` name is an `id_` with a `delimited_name` child holding the text between the delimiters.

An `object_statement` names the kind of object in `object_kind` and keeps its options as names, constants and
parenthesized token groups without telling them apart. The options of `CREATE DATABASE` and graph `MATCH` patterns are
kept the same way.

## Known limitations

- sqlcmd substitutes `$(Name)` before the server reads the script, so a variable that stands for a clause or for part
  of a statement gives a parse error: only the substituted text can be parsed.
- `WINDOW`, `THROW`, `ENABLE` and `DISABLE` need `AS` to be an alias: without it they begin a clause or a statement.
- `OPENJSON` is not accepted as a column name.
- The date part of `DATEADD`, `DATEDIFF` and the like parses as a column name: the call is an ordinary one.
- `ALTER SERVER CONFIGURATION SET` parses only with `SET name =` or `SET (`.
- `CHANGETABLE`, the parameters of `EXECUTE ('...', ...) AT server`, `CREATE DEFAULT`, `CREATE RULE` and the
  `LANGUAGE` term of `CONTAINS` and `FREETEXT` give parse errors, in a module body too.
- SSMS template parameters (`<name, type, value>`) are replaced by SSMS before the script runs and give parse errors.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

Changes made here are [MIT](LICENSE), which also retains the copyright of the
[ANTLR T-SQL grammar](https://github.com/antlr/grammars-v4/tree/master/sql/tsql) authors, from whose MIT-licensed rules
this grammar is adapted. The upstream grammar by Crary Systems is [BSD-2-Clause](LICENSE-BSD-2-Clause).
