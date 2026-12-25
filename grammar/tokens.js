const ID = /[\p{L}_#][\p{L}\p{N}_#$@]*/u;
const SQUARE_BRACKET_ID = /\[([^\]]|\]\])+\]/;
const QUOTED_ID = /"([^"]|"")+"/;
const LOCAL_ID = /@[\p{L}\p{N}_$@#]+/u;
const STRING = /N?'([^']|'')*'/;
const NUMBER = /([0-9]+\.[0-9]+|[0-9]+\.|\.?[0-9]+)/;
// One character, so that the longer `--` and `/*` comment tokens always win. ~keep
const OPERATOR = /[^\s\p{L}\p{N}_'"\[\](),;.@#]/u;

// An SSMS template parameter `<name, type, value>`. Commas and parentheses are balanced, so that a comparison inside a
// call is not read as one. ~keep
const PARAMETER_NAME = /[^<>,='()\r\n]*/;
const PARAMETER_TYPE = /,[^<>,()'\r\n]*(\([^()<>\r\n]*\)[ \t]*)?/;
// The value may be left out.
const PARAMETER_VALUE = /(,('[^'\r\n]*'|\([^<>()'\r\n]*\)|[^<>()'\r\n])*)?/;
const PARAMETER = seq(/<[ \t]*[\p{L}_]/u, PARAMETER_NAME, PARAMETER_TYPE, PARAMETER_VALUE, ">");
// One name, which may be joined to the text around it as in `df_<column_name, sysname, c>`.
const TEMPLATE_PARAMETER = seq(
  optional(/#+|#*[\p{L}\p{N}_]*_/u),
  PARAMETER,
  repeat(choice(PARAMETER, /[\p{L}\p{N}_]+/u)),
);
// One whose name or value is a variable, or that follows `@`.
const TEMPLATE_VARIABLE = choice(
  seq("@", PARAMETER),
  seq(/<[ \t]*@/, PARAMETER_NAME, PARAMETER_TYPE, PARAMETER_VALUE, ">"),
  seq(/<[ \t]*[\p{L}_]/u, PARAMETER_NAME, PARAMETER_TYPE, /,[ \t]*@[\p{L}\p{N}_$@#]+[ \t]*>/u),
);

module.exports = {
  ID,
  SQUARE_BRACKET_ID,
  QUOTED_ID,
  LOCAL_ID,
  STRING,
  NUMBER,
  OPERATOR,
  TEMPLATE_PARAMETER,
  TEMPLATE_VARIABLE,
};
