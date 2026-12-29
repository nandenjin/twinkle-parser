import fs from 'fs'
import path from 'path'
import parseArgs from 'minimist'
import consola from 'consola'
import iconv from 'iconv-lite'
import { default as parse, FIELD_KEYS, KDBCourse, KDBCourseWithId, parseArray } from '.'
import { repairCSV } from './util/csv'

export interface CLIOutput {
  [key: string]: Partial<KDBCourse>
}

interface PackageJSON {
  version: string
}

export default function (pkg: PackageJSON, _argv: string[]): number {
  const argv = parseArgs(_argv.slice(2), { boolean: ['array'] })

  // * Help
  if (argv.h || argv.help) {
    consola.log(
      `* twinkle-parser
Usage: twinkle-parser PATH_TO_SOURCE_CSV

Options:
-o FILENAME / --out FILENAME : Export JSON to specified file
-p / --pretty : Prettify output
--array : Export an array with the course ID on each item
--fields : Fields to be included (comma-separated, specifing all if not set)
-h / --help : See this help
-v / --version : Print version info
`
    )
    return 0
  } else if (argv.v || argv.version) {
    consola.log('v' + pkg.version)
    return 0
  }

  // Input filename
  const filename = argv._[0]

  // Prettify flag
  const prettyFlag = argv.p || argv.pretty

  const fields = argv.fields ? argv.fields.split(',') : FIELD_KEYS

  for (const key of fields) {
    if (!FIELD_KEYS.includes(key)) {
      consola.error(`Unknown field "${key}"`)
      consola.info(`Supported fields: ${FIELD_KEYS.join(',')}`)
      return 1
    }
  }

  // Output filepath
  const outPath = argv.o || argv.out

  if (!filename) {
    consola.fatal('Filename is required')
    consola.info('Add -h / --help option to see usage')
    return 1
  }

  let csvData = iconv
    .decode(fs.readFileSync(filename), 'Shift_JIS')
    .replace(/\s+$/gm, '')

  if (csvData.match(/^\s*"/)) {
    csvData = repairCSV(csvData)
  } else {
    consola.warn(
      'Unexpected CSV format. Some optional steps may be skipped (ex: CSV repairment)'
    )
  }

  const result: CLIOutput | KDBCourseWithId[] = argv.array ? parseArray(csvData) : parse(csvData)

  for (const course of Object.values<Partial<KDBCourse>>(result)) {
    for (const key of FIELD_KEYS) {
      if (!fields.includes(key)) {
        delete course[key as keyof KDBCourse]
      }
    }
  }

  const outputJSON = JSON.stringify(result, null, prettyFlag ? 2 : 0)

  if (outPath) {
    fs.writeFileSync(path.resolve(outPath), outputJSON)
  } else {
    process.stdout.write(outputJSON)
  }

  return 0
}
