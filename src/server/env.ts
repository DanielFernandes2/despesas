import { parseEnv } from './env-schema'

/**
 * Variáveis de ambiente validadas, avaliadas uma vez na importação.
 * Só código de servidor deve importar este arquivo.
 */
export const env = parseEnv(process.env)
