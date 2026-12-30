import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const { UNIVERSO_QA_URL, UNIVERSO_QA_KEY, UNIVERSO_QA_MEDIA } = process.env;
const url = new URL(UNIVERSO_QA_URL ?? "http://127.0.0.1:54321");
assert(
  ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname),
  "Usa una instancia local y desechable.",
);
assert(
  UNIVERSO_QA_KEY && UNIVERSO_QA_MEDIA,
  "Indica la clave pública local y la carpeta de archivos de prueba.",
);

const run = randomUUID().slice(0, 8);
const password = randomUUID();
async function success(label, operation) {
  const { data, error } = await operation;
  assert(!error, `${label}: ${error?.message}`);
  return data;
}

async function createAccount(name) {
  const client = createClient(url.href, UNIVERSO_QA_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const email = `universo-${run}-${name.toLowerCase()}@example.com`;
  const { user } = await success(
    `Crear cuenta ${name}`,
    client.auth.signUp({ email, password, options: { data: { display_name: name } } }),
  );
  const session = await success(
    `Iniciar sesión ${name}`,
    client.auth.signInWithPassword({ email, password }),
  );
  assert.equal(session.user.id, user.id);
  return { client, email, id: user.id };
}

const [owner, invited, outsider] = await Promise.all([
  createAccount("Ada"),
  createAccount("Bea"),
  createAccount("Ciro"),
]);
for (const account of [owner, invited, outsider]) {
  assert.deepEqual(await success("Lista inicial", account.client.rpc("list_my_spaces")), []);
}

async function createConstellation(name) {
  return success(
    "Crear constelación",
    owner.client.rpc("save_constellation", {
      p_space: null,
      p_name: name,
      p_description: "Datos desechables",
      p_avatar: "stars",
    }),
  );
}

const space = await createConstellation(`Compartida ${run}`);
const privateSpace = await createConstellation(`Privada ${run}`);
const token = await success(
  "Crear invitación",
  owner.client.rpc("create_space_invitation", { p_space: space, p_email: invited.email }),
);
assert.deepEqual(
  await success(
    "Validar otro correo",
    outsider.client.rpc("preview_space_invitation", { p_token: token }),
  ),
  [],
);
const [invite] = await success(
  "Revisar enlace",
  invited.client.rpc("preview_space_invitation", { p_token: token }),
);
assert.equal(invite.inviter_name, "Ada");
assert.deepEqual(
  await success(
    "Un enlace anterior conserva su requisito de token",
    invited.client.rpc("list_incoming_space_invitations"),
  ),
  [],
);
await success(
  "Aceptar invitación",
  invited.client.rpc("answer_space_invitation", {
    p_invitation: invite.id,
    p_token: token,
    p_accept: true,
  }),
);
assert.deepEqual(
  (await success("Consultar constelación aceptada", invited.client.rpc("list_my_spaces"))).map(
    (row) => row.id,
  ),
  [space],
);

const requestSpace = await createConstellation(`Solicitudes ${run}`);
await success(
  "Enviar solicitud interna",
  owner.client.rpc("send_space_invitation", {
    p_space: requestSpace,
    p_email: invited.email.toUpperCase(),
  }),
);
assert.deepEqual(
  await success("La solicitud es privada", outsider.client.rpc("list_incoming_space_invitations")),
  [],
);
const [request] = await success(
  "Ver solicitud recibida",
  invited.client.rpc("list_incoming_space_invitations"),
);
assert.equal(request.space_name, `Solicitudes ${run}`);
const reply = (client, id, accept) =>
  client.rpc("answer_incoming_space_invitation", {
    p_invitation: id,
    p_accept: accept,
  });
assert.equal((await reply(outsider.client, request.id, true)).error?.code, "42501");
assert.equal(
  await success("Aceptar en la bandeja", reply(invited.client, request.id, true)),
  requestSpace,
);
assert.deepEqual(
  await success(
    "Retirar solicitud aceptada",
    invited.client.rpc("list_incoming_space_invitations"),
  ),
  [],
);
assert.equal((await reply(invited.client, request.id, true)).error?.code, "42501");
await success(
  "Enviar invitación que se rechazará",
  owner.client.rpc("send_space_invitation", {
    p_space: requestSpace,
    p_email: outsider.email,
  }),
);
assert.equal(
  (
    await owner.client.rpc("send_space_invitation", {
      p_space: requestSpace,
      p_email: `sin-cuenta-${run}@example.com`,
    })
  ).error?.code,
  "P0002",
);
const [declined] = await success(
  "Ver solicitud para rechazar",
  outsider.client.rpc("list_incoming_space_invitations"),
);
assert.equal(await success("Rechazar solicitud", reply(outsider.client, declined.id, false)), null);
assert.deepEqual(
  await success("Rechazar no concede acceso", outsider.client.rpc("list_my_spaces")),
  [],
);
const publicToken = await success(
  "Crear enlace sin destinatario",
  owner.client.rpc("create_space_invitation", {
    p_space: requestSpace,
    p_email: null,
  }),
);
const [link] = await success(
  "Abrir enlace privado",
  outsider.client.rpc("preview_space_invitation", { p_token: publicToken }),
);
assert.equal((await reply(outsider.client, link.id, true)).error?.code, "42501");
assert.equal(
  await success(
    "Aceptar por enlace",
    outsider.client.rpc("answer_space_invitation", {
      p_invitation: link.id,
      p_token: publicToken,
      p_accept: true,
    }),
  ),
  requestSpace,
);
for (const account of [invited, outsider]) {
  await success(
    "Retirar acceso de prueba de solicitudes",
    owner.client.rpc("change_constellation_member", {
      p_space: requestSpace,
      p_member: account.id,
      p_role: "revoke",
    }),
  );
}

const ownerBucket = owner.client.storage.from("memories");
async function upload(target, title, file, mime, preview) {
  const id = randomUUID();
  const contents = await readFile(join(UNIVERSO_QA_MEDIA, file));
  const path = await success(
    "Reservar original",
    owner.client.rpc("reserve_memory_upload", {
      p_space: target,
      p_id: id,
      p_mime: mime,
      p_size: contents.length,
    }),
  );
  await success(
    `Cargar ${mime}`,
    ownerBucket.upload(path, new Blob([contents], { type: mime }), { upsert: false }),
  );
  const displayPath = preview ? path.replace(/\/original$/, "/preview.jpg") : path;
  if (preview) {
    const jpeg = await readFile(join(UNIVERSO_QA_MEDIA, preview));
    await success(
      "Cargar vista JPEG",
      ownerBucket.upload(displayPath, new Blob([jpeg], { type: "image/jpeg" }), { upsert: false }),
    );
  }
  await success(
    "Confirmar recuerdo",
    owner.client.rpc("finish_memory_upload", {
      p_space: target,
      p_id: id,
      p_title: title,
      p_story: "",
      p_location: "",
      p_captured_on: "2026-12-30",
      p_group: null,
    }),
  );
  return { id, path, displayPath, contents };
}

const photo = await upload(space, "JPEG", "qa.jpg", "image/jpeg");
const video = await upload(space, "MP4", "qa.mp4", "video/mp4");
const heic = await upload(space, "HEIC", "qa.heic", "image/heic", "preview.jpg");
const privatePhoto = await upload(privateSpace, "Privado", "qa.jpg", "image/jpeg");
const rows = await success(
  "Ver recuerdos compartidos",
  invited.client.from("memories").select("title,author_name").order("title"),
);
assert.deepEqual(
  rows.map(({ title }) => title),
  ["HEIC", "JPEG", "MP4"],
);
assert(rows.every(({ author_name }) => author_name === "Ada"));
assert.deepEqual(
  await success("Consultar como persona ajena", outsider.client.from("memories").select("id")),
  [],
);

async function checkDenied(account, path) {
  const { error } = await account.client.storage.from("memories").createSignedUrl(path, 60);
  assert(error, "Una cuenta sin acceso obtuvo una URL firmada.");
}

const invitedBucket = invited.client.storage.from("memories");
const signed = await success(
  "Firmar biblioteca compartida",
  invitedBucket.createSignedUrls([photo.path, video.path, heic.path, heic.displayPath], 60),
);
assert(signed.every((item) => item.signedUrl && !item.error));
for (const [index, item] of signed.entries()) {
  const response = await fetch(item.signedUrl);
  assert.equal(response.status, 200);
  if (index < 3)
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      [photo.contents, video.contents, heic.contents][index],
    );
}
await checkDenied(invited, privatePhoto.path);
await checkDenied(outsider, photo.path);

const place = await success(
  "Crear el lugar del plan",
  owner.client
    .from("places")
    .insert({ space_id: space, name: "Parque de prueba" })
    .select("id")
    .single(),
);
const planFields = {
  title: "Pasear por el parque",
  description: "",
  category: "Naturaleza",
  place_id: place.id,
  budget: 22.5,
  currency: "PEN",
  priority: "normal",
  status: "pending",
  target_on: "2027-02-01",
  reference_url: null,
  notes: "",
  cover_memory_id: photo.id,
  album_id: null,
  visited_on: null,
};
const savePlan = (client, fields, memories, plan = null, createAlbum = false) =>
  client.rpc("save_constellation_plan", {
    p_space: space,
    p_plan: plan,
    p_fields: fields,
    p_memories: memories,
    p_create_album: createAlbum,
  });
assert(
  (await savePlan(owner.client, planFields, [privatePhoto.id])).error,
  "Un plan aceptó un recuerdo de otra constelación.",
);
const plan = await success("Crear plan compartido", savePlan(owner.client, planFields, [photo.id]));
assert.deepEqual(
  await success("Consultar planes como ajeno", outsider.client.from("plans").select("id")),
  [],
);
assert(
  (await savePlan(invited.client, planFields, [photo.id], plan)).error,
  "La cuenta invitada editó el plan del creador.",
);
const draw = {
  p_space: space,
  p_draw: randomUUID(),
  p_plan: plan,
  p_temporary: null,
  p_people: [owner.id, invited.id],
};
assert((await invited.client.rpc("accept_plan_draw", { ...draw, p_people: [outsider.id] })).error);
await success("Aceptar resultado de la ruleta", invited.client.rpc("accept_plan_draw", draw));
await success("Reintento del resultado", invited.client.rpc("accept_plan_draw", draw));
const persisted = await success(
  "Leer plan compartido",
  invited.client.from("plans").select("status,author_name,budget").eq("id", plan).single(),
);
assert.deepEqual(persisted, { status: "pending", author_name: "Ada", budget: 22.5 });
assert.equal(
  (
    await success(
      "Historial de la ruleta",
      invited.client.from("plan_draws").select("result,participants").eq("plan_id", plan),
    )
  ).length,
  1,
);
await success(
  "Registrar visita y crear álbum",
  savePlan(
    owner.client,
    { ...planFields, status: "done", visited_on: "2027-02-01" },
    [photo.id],
    plan,
    true,
  ),
);
const completed = await success(
  "Leer visita y álbum vinculados",
  invited.client.from("plans").select("visited_on,album_id").eq("id", plan).single(),
);
const albumCards = await success(
  "Leer portadas y recuentos sin cargar toda la galería",
  invited.client.rpc("constellation_album_cards", { p_space: space }),
);
const linkedAlbum = albumCards.find(({ id }) => id === completed.album_id);
assert.equal(Number(linkedAlbum.memory_count), 1);
assert.equal(linkedAlbum.cover.id, photo.id);
assert.deepEqual(
  await success(
    "Ocultar tarjetas de álbumes a una cuenta ajena",
    outsider.client.rpc("constellation_album_cards", { p_space: space }),
  ),
  [],
);
await success(
  "Actualizar marcador y estado",
  owner.client
    .from("places")
    .update({ latitude: -12.04, longitude: -77.03, status: "visited", visited_on: "2027-02-01" })
    .eq("id", place.id)
    .select("id")
    .single(),
);
const territory = { country_code: "PER", level: "ADM1", code: "PE-LIM" };
await success(
  "Colorear un territorio",
  invited.client.rpc("save_territory_status", {
    p_space: space,
    p_country: territory.country_code,
    p_level: territory.level,
    p_code: territory.code,
    p_name: "Lima",
    p_status: "pending",
  }),
);
await success(
  "Guardar favorito territorial",
  invited.client.from("territory_favorites").insert({ space_id: space, ...territory }),
);
assert.deepEqual(
  await success(
    "Consultar el color territorial",
    owner.client.from("place_territories").select("status").eq("space_id", space),
  ),
  [{ status: "pending" }],
);
assert.deepEqual(
  await success(
    "Consultar favoritos territoriales ajenos",
    owner.client.from("territory_favorites").select("code"),
  ),
  [],
);
assert.deepEqual(
  await success(
    "Consultar mapa como ajeno",
    outsider.client.from("place_territories").select("code"),
  ),
  [],
);
assert.equal(completed.visited_on, "2027-02-01");
assert(completed.album_id);
assert.deepEqual(
  await success(
    "Leer recuerdo del álbum del plan",
    invited.client.from("group_members").select("memory_id").eq("group_id", completed.album_id),
  ),
  [{ memory_id: photo.id }],
);

const board = await success(
  "Crear pizarra",
  owner.client.rpc("save_whiteboard", {
    p_space: space,
    p_board: null,
    p_title: "Dibujo de QA",
    p_background: "paper",
  }),
);
const item = randomUUID();
const stroke = {
  kind: "stroke",
  tool: "pencil",
  x: 0,
  y: 0,
  opacity: 1,
  color: "#8b4a34",
  size: 5,
  stylus: true,
  points: [
    [5, 5, 0.4, 15, 4],
    [80, 90, 0.65, 12, 4],
  ],
};
const boardChange = {
  p_space: space,
  p_board: board,
  p_item: item,
  p_op: randomUUID(),
  p_version: 0,
  p_rank: 1,
  p_body: stroke,
};

function withDeadline(promise, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), 8000);
    }),
  ]).finally(() => clearTimeout(timer));
}
let receive;
const received = new Promise((resolve) => {
  receive = resolve;
});
let listening;
const subscribedToChanges = new Promise((resolve) => {
  listening = resolve;
});
const channel = invited.client
  .channel(`qa:${board}`)
  .on("system", {}, ({ extension, status }) => {
    if (extension === "postgres_changes" && status === "ok") listening();
  })
  .on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "whiteboard_items",
      filter: `board_id=eq.${board}`,
    },
    (payload) => receive(payload.new),
  );
try {
  await withDeadline(
    new Promise((resolve, reject) =>
      channel.subscribe((status, error) => {
        if (status === "SUBSCRIBED") resolve();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
          reject(error ?? new Error(status));
      }),
    ),
    "Realtime no se conectó.",
  );
  await withDeadline(
    subscribedToChanges,
    "Realtime aún no estaba escuchando cambios de PostgreSQL.",
  );
  const [firstItem] = await success(
    "Guardar un trazo",
    owner.client.rpc("edit_whiteboard_item", boardChange),
  );
  assert.equal(firstItem.author_name, "Ada");
  assert.equal(firstItem.version, 1);
  const event = await withDeadline(received, "La cuenta invitada no recibió el trazo en vivo.");
  assert.equal(event.id, item);
} finally {
  await invited.client.removeChannel(channel);
}
assert.equal(
  (
    await success(
      "Reintentar el mismo trazo",
      owner.client.rpc("edit_whiteboard_item", boardChange),
    )
  )[0].version,
  1,
);
const [editedItem] = await success(
  "Otra persona mueve el trazo",
  invited.client.rpc("edit_whiteboard_item", {
    ...boardChange,
    p_op: randomUUID(),
    p_version: 1,
    p_body: { ...stroke, x: 10 },
  }),
);
assert.equal(editedItem.version, 2);
assert.equal(editedItem.author_name, "Ada");
assert(
  (
    await owner.client.rpc("edit_whiteboard_item", {
      ...boardChange,
      p_op: randomUUID(),
      p_version: 1,
    })
  ).error,
  "Una edición anterior sustituyó una versión nueva.",
);
const collaborators = await success(
  "Leer aportaciones",
  invited.client.rpc("whiteboard_collaborators", { p_space: space, p_board: board }),
);
assert.deepEqual(collaborators.map(({ actor_name }) => actor_name).sort(), ["Ada", "Bea"]);
assert.deepEqual(
  await success(
    "Consultar la pizarra como ajeno",
    outsider.client.from("whiteboard_items").select("id").eq("board_id", board),
  ),
  [],
);

const journal = await success(
  "Guardar entrada",
  owner.client.rpc("save_journal_entry", {
    p_space: space,
    p_entry: null,
    p_title: "Una mañana",
    p_story: "Un paseo para recordar.",
    p_on: "2026-12-30",
    p_mood: "calm",
    p_board: board,
    p_memories: [photo.id],
  }),
);
await success(
  "Comentar con otra cuenta",
  invited.client.rpc("add_journal_comment", {
    p_space: space,
    p_entry: journal,
    p_body: "Recordé ese día.",
  }),
);
assert.deepEqual(
  await success(
    "Leer autores del diario",
    owner.client.from("journal_comments").select("author_name").eq("entry_id", journal),
  ),
  [{ author_name: "Bea" }],
);
assert.deepEqual(
  await success(
    "Consultar diario como ajeno",
    outsider.client.from("journal_entries").select("id").eq("id", journal),
  ),
  [],
);

const opensAt = Date.now() + 6500;
const capsule = await success(
  "Crear borrador de cápsula",
  owner.client.rpc("save_capsule_draft", {
    p_space: space,
    p_capsule: null,
    p_title: "Para después",
    p_message: "Contenido reservado",
    p_opens: new Date(opensAt).toISOString(),
    p_recipients: [invited.id],
  }),
);
assert.deepEqual(
  await success(
    "Ocultar borrador al destinatario",
    invited.client.rpc("list_time_capsules", { p_space: space }),
  ),
  [],
);
const [file] = await success(
  "Reservar adjunto",
  owner.client.rpc("reserve_capsule_file", {
    p_space: space,
    p_capsule: capsule,
    p_filename: "capsula.jpg",
    p_mime: "image/jpeg",
    p_bytes: photo.contents.length,
  }),
);
await success(
  "Subir adjunto privado",
  owner.client.storage
    .from("capsule-files")
    .upload(file.path, new Blob([photo.contents], { type: "image/jpeg" }), { upsert: false }),
);
await success(
  "Sellar cápsula",
  owner.client.rpc("seal_time_capsule", { p_space: space, p_capsule: capsule }),
);
const recipientCapsules = await success(
  "Leer sobre sellado",
  invited.client.rpc("list_time_capsules", { p_space: space }),
);
assert.equal(recipientCapsules[0].state, "sealed");
assert.deepEqual(
  await success(
    "Ocultar el mensaje antes de abrir",
    invited.client.from("capsule_messages").select("message").eq("capsule_id", capsule),
  ),
  [],
);
assert(
  (await invited.client.storage.from("capsule-files").createSignedUrl(file.path, 30)).error,
  "Se firmó un archivo sellado antes del plazo.",
);
assert(
  (await invited.client.rpc("open_time_capsule", { p_space: space, p_capsule: capsule })).error,
  "La cápsula se abrió antes de su fecha.",
);
assert.equal(
  (
    await success(
      "El autor puede leer su mensaje",
      owner.client.from("capsule_messages").select("message").eq("capsule_id", capsule).single(),
    )
  ).message,
  "Contenido reservado",
);
await new Promise((resolve) => setTimeout(resolve, Math.max(0, opensAt - Date.now() + 500)));
assert(
  (await outsider.client.rpc("open_time_capsule", { p_space: space, p_capsule: capsule })).error,
  "Una cuenta ajena abrió la cápsula.",
);
assert(
  (await invited.client.storage.from("capsule-files").createSignedUrl(file.path, 30)).error,
  "Se firmó un archivo antes de que el destinatario lo abriera.",
);
await success(
  "Abrir cápsula disponible",
  invited.client.rpc("open_time_capsule", { p_space: space, p_capsule: capsule }),
);
assert.equal(
  (
    await success(
      "Leer mensaje abierto",
      invited.client.from("capsule_messages").select("message").eq("capsule_id", capsule).single(),
    )
  ).message,
  "Contenido reservado",
);
const capsuleUrl = await success(
  "Firmar archivo de la cápsula abierta",
  invited.client.storage.from("capsule-files").createSignedUrl(file.path, 30),
);
assert.equal((await fetch(capsuleUrl.signedUrl)).status, 200);

const fromGuest = await success(
  "Una invitada prepara una cápsula para el creador",
  invited.client.rpc("save_capsule_draft", {
    p_space: space,
    p_capsule: null,
    p_title: "Para Ada",
    p_message: "Un saludo para quien creó la constelación.",
    p_opens: new Date(Date.now() + 60_000).toISOString(),
    p_recipients: [owner.id],
  }),
);
await success(
  "Sellar con la cuenta creadora como destinataria",
  invited.client.rpc("seal_time_capsule", { p_space: space, p_capsule: fromGuest }),
);
assert.deepEqual(
  await success(
    "El creador espera para leer la cápsula que recibió",
    owner.client.from("capsule_messages").select("message").eq("capsule_id", fromGuest),
  ),
  [],
);

await success(
  "Retirar acceso",
  owner.client.rpc("change_constellation_member", {
    p_space: space,
    p_member: invited.id,
    p_role: "revoke",
  }),
);
assert.deepEqual(
  await success("Consultar después de revocar", invited.client.from("memories").select("id")),
  [],
);
assert.deepEqual(
  await success("Consultar planes después de revocar", invited.client.from("plans").select("id")),
  [],
);
for (const item of signed) await checkDenied(invited, item.path);
assert(
  (await invited.client.storage.from("capsule-files").createSignedUrl(file.path, 30)).error,
  "Una cuenta revocada obtuvo una nueva firma para la cápsula.",
);
assert.equal(
  (await fetch(signed[0].signedUrl)).status,
  200,
  "La firma anterior conserva su vigencia residual.",
);

console.log(
  "Auth, multimedia privada, revocación, planes, ruleta, mapa, pizarra en tiempo real, diario y apertura de cápsulas: verificados con Supabase local.",
);
