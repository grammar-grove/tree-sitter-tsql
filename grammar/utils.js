// A keyword is one case-insensitive token, matched as a whole word. ~keep
const kw = (word) => alias(new RegExp(word, "i"), word);
const commaSep1 = (rule) => seq(rule, repeat(seq(",", rule)));
const parens = (...rule) => seq("(", ...rule, ")");

// Words that are keywords only when they stand together, so that the first stays a name. ~keep
const phraseToken = (text) => {
  const pattern = text.replaceAll(/[A-Z]/g, (letter) => `[${letter}${letter.toLowerCase()}]`).replaceAll(" ", "\\s+");
  return alias(token(prec(1, new RegExp(pattern))), text);
};

module.exports = { kw, commaSep1, parens, phraseToken };
