/**
 * Self-contained page-context Brightspace (D2L) API scraper.
 * Executed inside the active WMU Elearning / Brightspace tab via scripting.executeScript
 * with world: 'MAIN' so it runs as a true first-party same-origin request.
 *
 * IMPORTANT: Do not reference any imports or outer variables inside this function.
 */
export async function scrapeBrightspaceInTab() {
  const origin = window.location.origin;

  try {
    let xsrfToken = '';
    try {
      xsrfToken = window.localStorage.getItem('XSRF.Token') || '';
    } catch {
      xsrfToken = '';
    }

    const baseHeaders = { Accept: 'application/json' };
    if (xsrfToken) {
      baseHeaders['X-Csrf-Token'] = xsrfToken;
    }

    async function fetchJson(path) {
      let res;
      try {
        res = await fetch(path, {
          method: 'GET',
          credentials: 'same-origin',
          headers: baseHeaders,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Brightspace fetch failed for ${path}: ${msg}`);
      }

      if (res.redirected && res.url && !res.url.startsWith(origin)) {
        throw new Error(
          `Brightspace redirected to login or returned non-JSON for ${path}. Refresh your Brightspace tab and make sure you are logged in.`
        );
      }

      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} for ${path}`);
        err.status = res.status;
        throw err;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('json')) {
        throw new Error(
          `Brightspace redirected to login or returned non-JSON for ${path}. Refresh your Brightspace tab and make sure you are logged in.`
        );
      }

      return res.json();
    }

    async function resolveApiVersions() {
      const fallback = { lp: '1.43', le: '1.74' };
      try {
        const versions = await fetchJson('/d2l/api/versions/');
        if (!Array.isArray(versions)) return fallback;
        const lp = versions.find((p) => String(p.ProductCode).toLowerCase() === 'lp');
        const le = versions.find((p) => String(p.ProductCode).toLowerCase() === 'le');
        return {
          lp: lp?.LatestVersion || fallback.lp,
          le: le?.LatestVersion || fallback.le,
        };
      } catch {
        return fallback;
      }
    }

    async function fetchFirstWorking(paths) {
      let lastError = null;
      for (const p of paths) {
        try {
          return await fetchJson(p);
        } catch (err) {
          lastError = err;
          if (err && (err.status === 401 || err.status === 403)) {
            throw err;
          }
        }
      }
      throw lastError || new Error('No Brightspace API version succeeded');
    }

    const versions = await resolveApiVersions();
    const lpCandidates = Array.from(new Set([versions.lp, '1.43', '1.35', '1.28']));
    const leCandidates = Array.from(new Set([versions.le, '1.74', '1.67', '1.55', '1.40']));

    // 1. Fetch active Course Offering enrollments (OrgUnitTypeId = 3)
    const courses = [];
    let bookmark = '';
    let pageCount = 0;

    while (pageCount < 10) {
      pageCount += 1;
      const qs = `orgUnitTypeId=3&isActive=true${bookmark ? `&bookmark=${encodeURIComponent(bookmark)}` : ''}`;
      const page = await fetchFirstWorking(
        lpCandidates.map((v) => `/d2l/api/lp/${v}/enrollments/myenrollments/?${qs}`)
      );

      const items = Array.isArray(page?.Items) ? page.Items : [];
      for (const entry of items) {
        if (entry?.Access?.IsActive === false) continue;
        const org = entry?.OrgUnit;
        if (!org || !org.Id) continue;
        courses.push({
          orgUnitId: org.Id,
          courseName: org.Code || org.Name || `Course ${org.Id}`,
        });
      }

      if (page?.PagingInfo?.HasMoreItems && page?.PagingInfo?.Bookmark) {
        bookmark = page.PagingInfo.Bookmark;
      } else {
        break;
      }
    }

    // 2. Fetch assignments (dropbox), quizzes, and content TOC per course
    const warnings = [];
    const rawByCourse = [];

    await Promise.all(
      courses.map(async (course) => {
        const courseBundle = {
          orgUnitId: course.orgUnitId,
          courseName: course.courseName,
          folders: [],
          quizzesPayload: null,
          toc: null,
        };

        const [dropboxRes, quizzesRes, tocRes] = await Promise.allSettled([
          fetchFirstWorking(
            leCandidates.map((v) => `/d2l/api/le/${v}/${course.orgUnitId}/dropbox/folders/`)
          ),
          fetchFirstWorking(
            leCandidates.map((v) => `/d2l/api/le/${v}/${course.orgUnitId}/quizzes/`)
          ),
          fetchFirstWorking(
            leCandidates.map((v) => `/d2l/api/le/${v}/${course.orgUnitId}/content/toc`)
          ),
        ]);

        if (dropboxRes.status === 'fulfilled') {
          courseBundle.folders = dropboxRes.value;
        } else {
          warnings.push(`${course.courseName}: dropbox unavailable`);
        }

        if (quizzesRes.status === 'fulfilled') {
          courseBundle.quizzesPayload = quizzesRes.value;
        } else {
          warnings.push(`${course.courseName}: quizzes unavailable`);
        }

        if (tocRes.status === 'fulfilled') {
          courseBundle.toc = tocRes.value;
        }

        rawByCourse.push(courseBundle);
      })
    );

    return {
      ok: true,
      origin,
      coursesCount: courses.length,
      rawByCourse,
      warnings,
    };
  } catch (err) {
    return {
      ok: false,
      origin,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
