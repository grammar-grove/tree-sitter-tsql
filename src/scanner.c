#include "tree_sitter/parser.h"

#include <stdint.h>
#include <wctype.h>

enum TokenType {
    COMMENT,
    BRACKET_NAME,
    QUOTED_NAME,
    ERROR_SENTINEL,
    NEVER,
};

void *tree_sitter_tsql_external_scanner_create(void) { return NULL; }

void tree_sitter_tsql_external_scanner_destroy(void *payload) {}

unsigned tree_sitter_tsql_external_scanner_serialize(void *payload, char *buffer) { return 0; }

void tree_sitter_tsql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {}

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

// The rest of a block comment after its opening `/`. Block comments nest; only the depth is counted.
static bool block_comment(TSLexer *lexer) {
    if (lexer->lookahead != '*') {
        return false;
    }
    advance(lexer);
    uint32_t depth = 1;
    while (depth > 0) {
        if (lexer->eof(lexer)) {
            return false;
        }
        int32_t c = lexer->lookahead;
        advance(lexer);
        if (c == '*' && lexer->lookahead == '/') {
            advance(lexer);
            depth--;
        } else if (c == '/' && lexer->lookahead == '*') {
            advance(lexer);
            depth++;
        }
    }
    return true;
}

// The text between the delimiters of `[name]` or `"name"`, where a doubled closing delimiter stands for itself.
static bool delimited_name(TSLexer *lexer, int32_t close) {
    bool empty = true;
    while (!lexer->eof(lexer)) {
        if (lexer->lookahead == close) {
            lexer->mark_end(lexer);
            advance(lexer);
            if (lexer->lookahead != close) {
                return !empty;
            }
        }
        advance(lexer);
        empty = false;
    }
    return false;
}

bool tree_sitter_tsql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
    if (!valid_symbols[ERROR_SENTINEL] && (valid_symbols[BRACKET_NAME] || valid_symbols[QUOTED_NAME])) {
        bool bracket = valid_symbols[BRACKET_NAME];
        lexer->result_symbol = bracket ? BRACKET_NAME : QUOTED_NAME;
        return delimited_name(lexer, bracket ? ']' : '"');
    }
    if (!valid_symbols[COMMENT]) {
        return false;
    }
    while (iswspace(lexer->lookahead)) {
        lexer->advance(lexer, true);
    }
    lexer->result_symbol = COMMENT;

    if (lexer->lookahead == '/') {
        advance(lexer);
        return block_comment(lexer);
    }
    if (lexer->lookahead != '-') {
        return false;
    }
    advance(lexer);
    if (lexer->lookahead != '-') {
        return false;
    }
    while (!lexer->eof(lexer) && lexer->lookahead != '\r' && lexer->lookahead != '\n') {
        advance(lexer);
    }
    return true;
}
