/* A cidade de demonstração é o próprio DataBridge —
   quem abre o app sem projeto por perto visita a cidade do autor. */

const c = (name, kind, lines, methods, file) => ({ name, kind, lines, methods, file })
const pkg = (name, classes) => ({
  name,
  classes: classes.map(x => ({ ...x, package: name, file: x.file ?? `src/main/java/${name.replace(/\./g, '/')}/${x.name}.java` })),
})

export const demoCity = {
  name: 'databridge',
  packages: [
    pkg('br.dev.databridge.core', [
      c('MigrationEngine', 'class', 412, 18),
      c('MigrationContext', 'class', 156, 14),
      c('RoutineRegistry', 'class', 98, 7),
      c('Routine', 'interface', 34, 4),
      c('SistemaOrigem', 'enum', 28, 2),
      c('MigrationResult', 'record', 22, 3),
    ]),
    pkg('br.dev.databridge.routines', [
      c('CopiarPessoas', 'class', 288, 11),
      c('CopiarFichas', 'class', 342, 13),
      c('CopiarEventos', 'class', 265, 10),
      c('CopiarLotacoes', 'class', 190, 8),
      c('CopiarCargos', 'class', 141, 7),
      c('CopiarHistoricos', 'class', 174, 8),
      c('CopiarDependentes', 'class', 128, 6),
      c('CopiarFerias', 'class', 119, 6),
      c('CopiarAfastamentos', 'class', 133, 6),
      c('RotinaBase', 'class', 220, 12),
    ]),
    pkg('br.dev.databridge.checkpoint', [
      c('CheckpointStore', 'class', 187, 9),
      c('ResumeService', 'class', 142, 6),
      c('Checkpoint', 'record', 19, 2),
    ]),
    pkg('br.dev.databridge.remap', [
      c('IdRemapService', 'class', 246, 12),
      c('RemapCache', 'class', 88, 6),
      c('RemapRepository', 'class', 134, 7),
      c('RemapEntry', 'record', 16, 2),
    ]),
    pkg('br.dev.databridge.jdbc', [
      c('PagedReader', 'class', 203, 9),
      c('BatchWriter', 'class', 228, 10),
      c('SourceDialect', 'interface', 41, 6),
      c('PostgresDialect', 'class', 117, 8),
      c('SqlServerDialect', 'class', 131, 8),
      c('ConnectionFactory', 'class', 96, 5),
    ]),
    pkg('br.dev.databridge.audit', [
      c('RunLogger', 'class', 112, 7),
      c('SkipLog', 'class', 84, 5),
      c('RunSummary', 'record', 24, 3),
    ]),
    pkg('br.dev.databridge.cli', [
      c('Main', 'class', 74, 3),
      c('ArgsParser', 'class', 129, 6),
      c('ConsoleReporter', 'class', 158, 9),
    ]),
  ],
  stats: { files: 32, classes: 32, lines: 4980, ms: 41 },
}
