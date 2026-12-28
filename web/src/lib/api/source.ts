import { sampleData } from './demo'
import { serverAddress, theServer, type DataSource } from './server'

/**
 * Where the screens get their data from, decided once at build time.
 *
 * <p>With a server address set, everything is read from and written to the
 * real server and the real database. With none set, the screens run on sample
 * data so the published site can be opened and read by anybody.
 *
 * <p>Set the address in `web/.env.local`, which git ignores:
 *
 * <pre>
 * VITE_SERVER=http://localhost:8080
 * </pre>
 */

export const runningOnSampleData: boolean = serverAddress === ''

export const data: DataSource = runningOnSampleData ? (sampleData as DataSource) : theServer
