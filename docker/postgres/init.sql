-- Roda só na primeira inicialização do volume.
-- Banco separado para testes de integração/E2E: os testes podem apagar dados à vontade
-- sem tocar no banco de desenvolvimento.
CREATE DATABASE despesas_test OWNER despesas;
