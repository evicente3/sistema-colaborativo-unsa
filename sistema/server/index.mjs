import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../data')
const PORT = Number(process.env.PORT || 3001)

let writeQueue = Promise.resolve()

function enqueueWrite(fn) {
  const next = writeQueue.then(fn, fn)
  writeQueue = next.catch(() => {})
  return next
}

async function readTable(filename) {
  const filePath = path.join(DATA_DIR, filename)
  try {
    const raw = await readFile(filePath, 'utf8')
    return JSON.parse(raw)
  } catch (err) {
    if (err && err.code === 'ENOENT') return []
    throw err
  }
}

async function writeTable(filename, rows) {
  await mkdir(DATA_DIR, { recursive: true })
  const filePath = path.join(DATA_DIR, filename)
  await writeFile(filePath, `${JSON.stringify(rows, null, 2)}\n`, 'utf8')
}

function normalizeProjectTasks(tasks, dependencies, projectId) {
  const projectTasks = tasks.filter((t) => t.project_id === projectId)
  const statusById = new Map(projectTasks.map((t) => [t.id, t.status]))

  return tasks.map((task) => {
    if (task.project_id !== projectId) return task
    const preds = dependencies
      .filter((d) => d.task_id === task.id)
      .map((d) => d.predecessor_id)
    const hasUnfinished = preds.some((predId) => statusById.get(predId) !== 'Hechas')
    if (hasUnfinished && task.status !== 'Bloqueadas') {
      return { ...task, status: 'Bloqueadas' }
    }
    if (!hasUnfinished && task.status === 'Bloqueadas') {
      return { ...task, status: 'Por hacer' }
    }
    return task
  })
}

function parseDurationDays(value, fallback = 1) {
  const parsed = Number(value)
  if (Number.isFinite(parsed) && parsed >= 1) return Math.round(parsed)
  return fallback
}

function getMemberRole(members, projectId, userId) {
  if (!userId) return null
  const member = members.find((m) => m.project_id === projectId && m.user_id === userId)
  if (!member) return null
  return member.role ?? 'member'
}

function hydrateTasks(projectId, tasks, dependencies, users) {
  const userById = new Map(users.map((u) => [u.id, u]))
  return tasks
    .filter((t) => t.project_id === projectId)
    .map((task) => {
      const owner = task.assignee_id ? userById.get(task.assignee_id) : null
      const predecessors = dependencies
        .filter((d) => d.task_id === task.id)
        .map((d) => d.predecessor_id)
      return {
        id: task.id,
        title: task.title,
        assignee_id: task.assignee_id ?? null,
        owner: owner ? owner.full_name : 'Sin asignar',
        initials: owner ? owner.initials : '—',
        startDate: task.start_date,
        dueDate: task.due_date,
        durationDays: parseDurationDays(task.duration_days, 1),
        status: task.status,
        predecessors,
        note: task.note ?? '',
      }
    })
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(JSON.stringify(payload))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

export const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`)
  const pathname = url.pathname

  try {
    if (req.method === 'GET' && pathname === '/api/users') {
      const users = await readTable('usuarios.json')
      sendJson(res, 200, users)
      return
    }

    if (req.method === 'GET' && pathname === '/api/projects') {
      const userId = url.searchParams.get('userId')
      const [projects, members] = await Promise.all([
        readTable('proyectos.json'),
        readTable('integrantes.json'),
      ])
      const visible = userId
        ? projects.filter((p) =>
            members.some((m) => m.project_id === p.id && m.user_id === userId),
          )
        : projects
      visible.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      sendJson(res, 200, visible)
      return
    }

    if (req.method === 'POST' && pathname === '/api/projects') {
      const body = await readBody(req)
      const name = String(body.name || '').trim()
      const userId = String(body.userId || '').trim()
      if (!name || !userId) {
        sendJson(res, 400, { error: 'Nombre de proyecto y usuario son requeridos.' })
        return
      }
      const created = await enqueueWrite(async () => {
        const [projects, members] = await Promise.all([
          readTable('proyectos.json'),
          readTable('integrantes.json'),
        ])
        const id = `proj-${randomUUID().slice(0, 8)}`
        const inviteCode = `SOEA-${randomUUID().slice(0, 4).toUpperCase()}`
        const project = {
          id,
          name,
          goal: String(body.goal || '').trim() || 'Espacio colaborativo del equipo.',
          invite_code: inviteCode,
          status: 'En curso',
          created_at: new Date().toISOString(),
        }
        projects.push(project)
        members.push({
          project_id: id,
          user_id: userId,
          role: 'coordinator',
          joined_at: new Date().toISOString(),
        })
        await Promise.all([
          writeTable('proyectos.json', projects),
          writeTable('integrantes.json', members),
        ])
        return project
      })
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'POST' && pathname === '/api/projects/join') {
      const body = await readBody(req)
      const inviteCode = String(body.inviteCode || '').trim().toUpperCase()
      const userId = String(body.userId || '').trim()
      if (!inviteCode || !userId) {
        sendJson(res, 400, { error: 'Código e identificador de usuario requeridos.' })
        return
      }
      const result = await enqueueWrite(async () => {
        const [projects, members] = await Promise.all([
          readTable('proyectos.json'),
          readTable('integrantes.json'),
        ])
        const project = projects.find(
          (p) => p.invite_code.toUpperCase() === inviteCode || p.id.toUpperCase() === inviteCode,
        )
        if (!project) return { status: 'not_found', project_id: null }
        const exists = members.some(
          (m) => m.project_id === project.id && m.user_id === userId,
        )
        if (exists) return { status: 'already_member', project_id: project.id }
        members.push({
          project_id: project.id,
          user_id: userId,
          role: 'member',
          joined_at: new Date().toISOString(),
        })
        await writeTable('integrantes.json', members)
        return { status: 'joined', project_id: project.id }
      })
      sendJson(res, 200, result)
      return
    }

    const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/)
    if (req.method === 'GET' && projectMatch) {
      const projectId = decodeURIComponent(projectMatch[1])
      const userId = url.searchParams.get('userId')
      const [projects, members, users, tasks, dependencies] = await Promise.all([
        readTable('proyectos.json'),
        readTable('integrantes.json'),
        readTable('usuarios.json'),
        readTable('tareas.json'),
        readTable('dependencias.json'),
      ])
      const project = projects.find((p) => p.id === projectId)
      if (!project) {
        sendJson(res, 404, { error: 'Proyecto no encontrado.' })
        return
      }
      if (userId && !members.some((m) => m.project_id === projectId && m.user_id === userId)) {
        sendJson(res, 403, { error: 'No perteneces a este proyecto.' })
        return
      }
      const userById = new Map(users.map((u) => [u.id, u]))
      const projectMembers = members
        .filter((m) => m.project_id === projectId)
        .map((m) => {
          const u = userById.get(m.user_id)
          return {
            user_id: m.user_id,
            email: u?.email ?? null,
            full_name: u?.full_name ?? 'Integrante',
            avatar_url: null,
            role: m.role ?? 'member',
            joined_at: m.joined_at,
          }
        })
      sendJson(res, 200, {
        project,
        members: projectMembers,
        tasks: hydrateTasks(projectId, tasks, dependencies, users),
      })
      return
    }

    const closeMatch = pathname.match(/^\/api\/projects\/([^/]+)\/close$/)
    if (req.method === 'POST' && closeMatch) {
      const projectId = decodeURIComponent(closeMatch[1])
      const updated = await enqueueWrite(async () => {
        const projects = await readTable('proyectos.json')
        const idx = projects.findIndex((p) => p.id === projectId)
        if (idx === -1) return null
        projects[idx] = { ...projects[idx], status: 'Completado' }
        await writeTable('proyectos.json', projects)
        return projects[idx]
      })
      if (!updated) {
        sendJson(res, 404, { error: 'Proyecto no encontrado.' })
        return
      }
      sendJson(res, 200, updated)
      return
    }

    const delegateMatch = pathname.match(/^\/api\/projects\/([^/]+)\/delegate$/)
    if (req.method === 'POST' && delegateMatch) {
      const projectId = decodeURIComponent(delegateMatch[1])
      const body = await readBody(req)
      const assignments = Array.isArray(body.assignments) ? body.assignments : []
      const result = await enqueueWrite(async () => {
        const [tasks, dependencies, users, members] = await Promise.all([
          readTable('tareas.json'),
          readTable('dependencias.json'),
          readTable('usuarios.json'),
          readTable('integrantes.json'),
        ])
        const role = getMemberRole(members, projectId, body.userId)
        if (role !== 'coordinator') {
          return { error: 'Solo el coordinador del proyecto puede delegar tareas automáticamente.', status: 403 }
        }
        const assignmentById = new Map(assignments.map((a) => [a.taskId, a]))
        const updatedTasks = tasks.map((task) => {
          if (task.project_id !== projectId || task.status === 'Hechas') return task
          const assigned = assignmentById.get(task.id)
          if (!assigned) return task
          const ownerUser = users.find((u) => u.full_name === assigned.owner)
          return {
            ...task,
            assignee_id: ownerUser ? ownerUser.id : task.assignee_id,
            start_date: assigned.startDate ?? task.start_date,
            due_date: assigned.dueDate ?? task.due_date,
          }
        })
        const normalized = normalizeProjectTasks(updatedTasks, dependencies, projectId)
        await writeTable('tareas.json', normalized)
        return { tasks: hydrateTasks(projectId, normalized, dependencies, users) }
      })
      if (result.error) {
        sendJson(res, result.status, { error: result.error })
        return
      }
      sendJson(res, 200, { tasks: result.tasks })
      return
    }

    const createTaskMatch = pathname.match(/^\/api\/projects\/([^/]+)\/tasks$/)
    if (req.method === 'POST' && createTaskMatch) {
      const projectId = decodeURIComponent(createTaskMatch[1])
      const body = await readBody(req)
      const createdResult = await enqueueWrite(async () => {
        const [tasks, dependencies, users, members] = await Promise.all([
          readTable('tareas.json'),
          readTable('dependencias.json'),
          readTable('usuarios.json'),
          readTable('integrantes.json'),
        ])
        if (getMemberRole(members, projectId, body.userId) !== 'coordinator') {
          return { error: 'Solo el coordinador del proyecto puede crear tareas.', status: 403 }
        }
        const isUnassigned =
          body.assignee_id === null || body.owner === '' || body.owner === 'Sin asignar'
        const ownerUser = isUnassigned
          ? null
          : body.assignee_id
            ? users.find((u) => u.id === body.assignee_id) ?? null
            : users.find((u) => u.full_name === body.owner) ?? null
        const taskId = `task-${randomUUID().slice(0, 8)}`
        const nextTask = {
          id: taskId,
          project_id: projectId,
          title: String(body.title || '').trim(),
          assignee_id: ownerUser ? ownerUser.id : null,
          start_date: body.startDate || '',
          due_date: body.dueDate || '',
          duration_days: parseDurationDays(body.durationDays, 1),
          status: body.status || 'Por hacer',
          note: String(body.note || ''),
        }
        const preds = Array.isArray(body.predecessors) ? body.predecessors : []
        const nextDeps = [
          ...dependencies,
          ...preds.map((predId) => ({ task_id: taskId, predecessor_id: predId })),
        ]
        const normalized = normalizeProjectTasks([...tasks, nextTask], nextDeps, projectId)
        await Promise.all([
          writeTable('tareas.json', normalized),
          writeTable('dependencias.json', nextDeps),
        ])
        return { tasks: hydrateTasks(projectId, normalized, nextDeps, users) }
      })
      if (createdResult.error) {
        sendJson(res, createdResult.status, { error: createdResult.error })
        return
      }
      sendJson(res, 201, { tasks: createdResult.tasks })
      return
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/)
    if (req.method === 'PATCH' && taskMatch) {
      const taskId = decodeURIComponent(taskMatch[1])
      const body = await readBody(req)
      const result = await enqueueWrite(async () => {
        const [tasks, dependencies, users, members] = await Promise.all([
          readTable('tareas.json'),
          readTable('dependencias.json'),
          readTable('usuarios.json'),
          readTable('integrantes.json'),
        ])
        const existing = tasks.find((t) => t.id === taskId)
        if (!existing) return { error: 'Tarea no encontrada.', status: 404 }
        const role = getMemberRole(members, existing.project_id, body.userId)
        if (role !== 'coordinator') {
          if (role !== 'member' || existing.assignee_id !== body.userId) {
            return {
              error: 'Solo puedes actualizar el estado y notas de tus tareas asignadas.',
              status: 403,
            }
          }
          const currentOwnerName = existing.assignee_id
            ? (users.find((u) => u.id === existing.assignee_id)?.full_name ?? 'Sin asignar')
            : 'Sin asignar'
          const currentPreds = dependencies
            .filter((d) => d.task_id === taskId)
            .map((d) => d.predecessor_id)
          const structuralChanged =
            (body.title !== undefined && String(body.title).trim() !== existing.title) ||
            (body.assignee_id !== undefined &&
              body.assignee_id !== (existing.assignee_id ?? null)) ||
            (body.owner !== undefined && body.owner !== currentOwnerName) ||
            (body.startDate !== undefined && body.startDate !== existing.start_date) ||
            (body.dueDate !== undefined && body.dueDate !== existing.due_date) ||
            (body.durationDays !== undefined &&
              parseDurationDays(body.durationDays, 1) !== parseDurationDays(existing.duration_days, 1)) ||
            (Array.isArray(body.predecessors) &&
              JSON.stringify([...body.predecessors].sort()) !== JSON.stringify([...currentPreds].sort()))
          if (structuralChanged) {
            return {
              error: 'Solo el coordinador puede modificar la estructura, fechas o responsables.',
              status: 403,
            }
          }
        }
        let nextAssigneeId = existing.assignee_id ?? null
        if (body.assignee_id === null || body.owner === '' || body.owner === 'Sin asignar') {
          nextAssigneeId = null
        } else if (body.assignee_id !== undefined) {
          const found = users.find((u) => u.id === body.assignee_id)
          if (found) nextAssigneeId = found.id
        } else if (body.owner !== undefined) {
          const found = users.find((u) => u.full_name === body.owner)
          if (found) nextAssigneeId = found.id
        }

        const updatedTasks = tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                title: body.title !== undefined ? String(body.title).trim() : t.title,
                assignee_id: nextAssigneeId,
                start_date: body.startDate !== undefined ? body.startDate : t.start_date,
                due_date: body.dueDate !== undefined ? body.dueDate : t.due_date,
                duration_days:
                  body.durationDays !== undefined
                    ? parseDurationDays(body.durationDays, parseDurationDays(t.duration_days, 1))
                    : parseDurationDays(t.duration_days, 1),
                status: body.status !== undefined ? body.status : t.status,
                note: body.note !== undefined ? String(body.note) : t.note,
              }
            : t,
        )

        const nextDeps = Array.isArray(body.predecessors)
          ? [
              ...dependencies.filter((d) => d.task_id !== taskId),
              ...body.predecessors.map((predId) => ({
                task_id: taskId,
                predecessor_id: predId,
              })),
            ]
          : dependencies

        const normalized = normalizeProjectTasks(updatedTasks, nextDeps, existing.project_id)
        await Promise.all([
          writeTable('tareas.json', normalized),
          writeTable('dependencias.json', nextDeps),
        ])
        return { tasks: hydrateTasks(existing.project_id, normalized, nextDeps, users) }
      })
      if (result.error) {
        sendJson(res, result.status, { error: result.error })
        return
      }
      sendJson(res, 200, { tasks: result.tasks })
      return
    }

    if (req.method === 'DELETE' && taskMatch) {
      const taskId = decodeURIComponent(taskMatch[1])
      const userId = url.searchParams.get('userId') || ''
      const result = await enqueueWrite(async () => {
        const [tasks, dependencies, users, members] = await Promise.all([
          readTable('tareas.json'),
          readTable('dependencias.json'),
          readTable('usuarios.json'),
          readTable('integrantes.json'),
        ])
        const existing = tasks.find((t) => t.id === taskId)
        if (!existing) return { error: 'Tarea no encontrada.', status: 404 }
        if (getMemberRole(members, existing.project_id, userId) !== 'coordinator') {
          return { error: 'Solo el coordinador del proyecto puede eliminar tareas.', status: 403 }
        }
        const remainingTasks = tasks.filter((t) => t.id !== taskId)
        const remainingDeps = dependencies.filter(
          (d) => d.task_id !== taskId && d.predecessor_id !== taskId,
        )
        const normalized = normalizeProjectTasks(
          remainingTasks,
          remainingDeps,
          existing.project_id,
        )
        await Promise.all([
          writeTable('tareas.json', normalized),
          writeTable('dependencias.json', remainingDeps),
        ])
        return { tasks: hydrateTasks(existing.project_id, normalized, remainingDeps, users) }
      })
      if (result.error) {
        sendJson(res, result.status, { error: result.error })
        return
      }
      sendJson(res, 200, { tasks: result.tasks })
      return
    }

    sendJson(res, 404, { error: 'Ruta no encontrada.' })
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : 'Error interno' })
  }
})

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => {
    console.log(`SOEA JSON server running on http://localhost:${PORT}`)
  })
}
