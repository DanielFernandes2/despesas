// No Next.js, `import 'server-only'` quebra o build se um módulo de servidor for parar
// no bundle do navegador. No Vitest não há bundle de navegador: o import vira este vazio.
export {}
