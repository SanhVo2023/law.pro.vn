declare module '*.open-next/worker.js' {
  const handler: { fetch: ExportedHandlerFetchHandler<CloudflareEnv> }
  export default handler
}
