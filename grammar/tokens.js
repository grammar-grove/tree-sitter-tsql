const ID = /[\p{L}_#][\p{L}\p{N}_#$@]*/u;
const SQUARE_BRACKET_ID = /\[([^\]]|\]\])+\]/;
const QUOTED_ID = /"([^"]|"")+"/;
const LOCAL_ID = /@[\p{L}\p{N}_$@#]+/u;
const STRING = /N?'([^']|'')*'/;
const NUMBER = /([0-9]+\.[0-9]+|[0-9]+\.|\.?[0-9]+)/;
// One character, so that the longer `--` and `/*` comment tokens always win. ~keep
const OPERATOR = /[^\s\p{L}\p{N}_'"\[\](),;.@#]/u;

module.exports = { ID, SQUARE_BRACKET_ID, QUOTED_ID, LOCAL_ID, STRING, NUMBER, OPERATOR };
