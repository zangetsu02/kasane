import { toHttp } from '../../utils/http'
import { confirmImport } from '../../utils/imports'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const created = await toHttp(() => confirmImport(body))
  setResponseStatus(event, 201)
  return created
})
