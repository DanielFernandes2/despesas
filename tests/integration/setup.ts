import { assertTestDatabase } from './test-db-guard'

// Executado em cada worker antes dos arquivos de teste.
assertTestDatabase(process.env.DATABASE_URL)
