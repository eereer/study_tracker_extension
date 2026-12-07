export function toValidIsoDate(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function buildOriginUrl(origin, relativeOrFull) {
  if (!relativeOrFull || typeof relativeOrFull !== 'string') return null;
  if (/^https?:\/\//i.test(relativeOrFull)) return relativeOrFull;
  if (!origin) return null;
  try {
    return new URL(relativeOrFull, origin).toString();
  } catch {
    return null;
  }
}

export function normalizeDropboxFolders({ orgUnitId, courseName, origin, folders }) {
  if (!Array.isArray(folders)) return [];
  const items = [];
  for (const folder of folders) {
    if (!folder || typeof folder !== 'object') continue;
    const dueIso = toValidIsoDate(folder.DueDate) || toValidIsoDate(folder.EndDate);
    if (!dueIso) continue;
    const id = folder.Id ?? folder.FolderId;
    const name = typeof folder.Name === 'string' ? folder.Name.trim() : '';
    if (id === undefined || id === null || !name) continue;

    items.push({
      uid: `bs:dropbox:${orgUnitId}:${id}`,
      title: name,
      course_name: courseName,
      item_type: 'assignment',
      official_due_date: dueIso,
      url: buildOriginUrl(
        origin,
        `/d2l/lms/dropbox/user/folder_submit_files.d2l?db=${encodeURIComponent(String(id))}&ou=${encodeURIComponent(String(orgUnitId))}`
      ),
    });
  }
  return items;
}

export function normalizeQuizzes({ orgUnitId, courseName, origin, quizzesPayload }) {
  const list = Array.isArray(quizzesPayload)
    ? quizzesPayload
    : Array.isArray(quizzesPayload?.Objects)
      ? quizzesPayload.Objects
      : [];

  const items = [];
  for (const quiz of list) {
    if (!quiz || typeof quiz !== 'object') continue;
    if (quiz.IsActive === false) continue;
    const dueIso = toValidIsoDate(quiz.DueDate) || toValidIsoDate(quiz.EndDate);
    if (!dueIso) continue;
    const id = quiz.QuizId ?? quiz.Id;
    const name = typeof quiz.Name === 'string' ? quiz.Name.trim() : '';
    if (id === undefined || id === null || !name) continue;

    items.push({
      uid: `bs:quiz:${orgUnitId}:${id}`,
      title: name,
      course_name: courseName,
      item_type: 'quiz',
      official_due_date: dueIso,
      url: buildOriginUrl(
        origin,
        `/d2l/lms/quizzing/user/quiz_summary.d2l?qi=${encodeURIComponent(String(id))}&ou=${encodeURIComponent(String(orgUnitId))}`
      ),
    });
  }
  return items;
}

export function normalizeContentToc({ orgUnitId, courseName, origin, toc }) {
  if (!toc || typeof toc !== 'object') return [];
  const items = [];

  function walkModules(modules) {
    if (!Array.isArray(modules)) return;
    for (const mod of modules) {
      if (!mod || typeof mod !== 'object') continue;

      if (Array.isArray(mod.Topics)) {
        for (const topic of mod.Topics) {
          if (!topic || typeof topic !== 'object') continue;
          const dueIso = toValidIsoDate(topic.DueDateTime) || toValidIsoDate(topic.EndDateTime);
          if (!dueIso) continue;
          const id = topic.TopicId ?? topic.Id;
          const title = typeof topic.Title === 'string' ? topic.Title.trim() : '';
          if (id === undefined || id === null || !title) continue;

          const topicUrl =
            buildOriginUrl(origin, topic.Url) ||
            buildOriginUrl(
              origin,
              `/d2l/le/content/${encodeURIComponent(String(orgUnitId))}/viewContent/${encodeURIComponent(String(id))}/View`
            );

          items.push({
            uid: `bs:content:${orgUnitId}:${id}`,
            title,
            course_name: courseName,
            item_type: 'content',
            official_due_date: dueIso,
            url: topicUrl,
          });
        }
      }

      if (Array.isArray(mod.Modules)) {
        walkModules(mod.Modules);
      }
    }
  }

  walkModules(toc.Modules);
  return items;
}

export function dedupeItems(items) {
  const byUid = new Map();
  for (const item of items) {
    if (!item || !item.uid) continue;
    byUid.set(item.uid, item);
  }
  return Array.from(byUid.values());
}
