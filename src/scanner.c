#include "tree_sitter/parser.h"

#include <stdint.h>
#include <wctype.h>

enum TokenType {
    COMMENT,
};

void *tree_sitter_TSQL_external_scanner_create(void) { return NULL; }

void tree_sitter_TSQL_external_scanner_destroy(void *payload) {}

unsigned tree_sitter_TSQL_external_scanner_serialize(void *payload, char *buffer) { return 0; }

void tree_sitter_TSQL_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {}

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

bool tree_sitter_TSQL_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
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
