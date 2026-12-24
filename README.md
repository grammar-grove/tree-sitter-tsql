# tree-sitter-tsql

[![CI](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for T-SQL, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [Crary-Systems/tree-sitter-tsql](https://github.com/Crary-Systems/tree-sitter-tsql) with its history.
Upstream changes are merged in by hand; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced
commit.

## Coverage

The grammar covers a subset of T-SQL:

- Queries: `WITH`, `DISTINCT`, `TOP`, `SELECT ... INTO`, joins, `CROSS`/`OUTER APPLY`, table hints, `WHERE`,
  `GROUP BY`, `HAVING`, `UNION`/`EXCEPT`/`INTERSECT`, `ORDER BY` with `OFFSET`/`FETCH`, `OPTION`.
- Changes: `INSERT`, `UPDATE`, `DELETE` with `TOP` and `OUTPUT`.
- Expressions: `CASE`, `IIF`, `CAST`, `CONVERT`, `PARSE`, function and method calls, window functions, ODBC escapes.
- Other statements: `EXECUTE`, `USE`, `SET ... ON|OFF`, transactions, `GO`, `CREATE TABLE`, `ALTER TABLE`, `DROP`,
  and `CREATE`/`ALTER` of views, procedures and functions.

Every function call is a `function_call` with a `name` and its arguments, whether the function is built in or not.
The reserved keywords of T-SQL are not accepted as unquoted names.

A view, procedure or function body is one `body` node that runs to the next `GO` or the end of the file, as the batch
does in SQL Server. The statements inside it are not parsed. Block comments nest.

A `[...]` or `"..."` name is an `id_` with a `delimited_name` child holding the text between the delimiters.

## Known limitations

These give parse errors unless said otherwise. They are not implemented yet; none needs a preprocessor.

- Procedural statements outside a module body: `DECLARE`, `SET @variable`, `IF`, `WHILE`, `BEGIN ... END`,
  `TRY ... CATCH`, `PRINT`, `RAISERROR`, `THROW`, `RETURN`. Most installation scripts use these.
- `MERGE`, `TRUNCATE`, `CREATE INDEX`, `GRANT` and other DDL and administration statements.
- `FOR XML`, `FOR JSON`, `PIVOT`, `UNPIVOT`, `TABLESAMPLE`, named windows.
  `ROLLUP (...)` and `CUBE (...)` parse as function calls.
- `CAST`, `TRY_CAST`, `PARSE`, `TRY_PARSE`, `IIF` and `NEXT`, though not reserved, are not accepted as unquoted column
  names. `AT` after a column is read as `AT TIME ZONE`, so it needs `AS` or delimiters as an alias.
- A table hint without `WITH` is recognised for `NOLOCK`, `READUNCOMMITTED`, `UPDLOCK`, `ROWLOCK`, `TABLOCK` and
  `HOLDLOCK`; other words in that position parse as the arguments of a table function.
- The date part of `DATEADD`, `DATEDIFF` and the like parses as a column name, since the call is an ordinary one.
- `GO` is recognised by the word, not by standing alone on its line.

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
