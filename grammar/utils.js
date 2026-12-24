// A keyword is one case-insensitive token, matched as a whole word. ~keep
const kw = (word) => alias(new RegExp(word, "i"), word);
const commaSep1 = (rule) => seq(rule, repeat(seq(",", rule)));
const parens = (...rule) => seq("(", ...rule, ")");

module.exports = { kw, commaSep1, parens };
