// Teste descartável com a API do Instagram. NÃO faz parte do app: não importa nada do projeto e não toca no banco.
// Serve para responder, com uma conta de verdade, se publicar por API funciona e se existe agendamento nativo.
// Uso: veja LEIA-ME.md nesta pasta. Rode com Node 22 ou mais novo.
//
// Variáveis de ambiente:
//   IG_TOKEN     token de longa duração da conta (gerado no painel do app da Meta). Nunca é impresso.
//   IMAGE_URL    endereço PÚBLICO de uma imagem JPEG sua (a Meta busca a imagem por esse endereço)
//   MODO         "checar" (padrão): só lê a conta e testa a criação do contêiner. Não publica nada.
//                "publicar": publica de verdade um post na conta. Exige CONFIRMAR=sim.
//   CONFIRMAR    "sim" para o modo publicar
//   CAPTION      legenda do post de teste (opcional)

// Tira espaços, quebras de linha e aspas que costumam vir junto ao colar
const token = (process.env.IG_TOKEN || '').replace(/\s+/g, '').replace(/^["']+|["']+$/g, '');
// Token que começa com "EAA" é do login do Facebook (API do Instagram com login do Facebook);
// token "IGAA" é do login do Instagram. Cada um fala com um endereço diferente.
const viaFacebook = token.startsWith('EAA');
const HOST = viaFacebook ? 'https://graph.facebook.com' : 'https://graph.instagram.com';
const imageUrl = process.env.IMAGE_URL;
const modo = process.env.MODO || 'checar';
const caption = process.env.CAPTION || 'Teste de publicação pelo painel';

function sair(msg) {
  console.error(msg);
  process.exit(1);
}

if (!token) sair('Falta IG_TOKEN.');
if (!imageUrl) sair('Falta IMAGE_URL (um endereço público de imagem JPEG).');
if (modo === 'publicar' && process.env.CONFIRMAR !== 'sim') {
  sair('O modo publicar cria um post de verdade na conta. Use CONFIRMAR=sim se for isso mesmo.');
}

// Nunca deixa o token aparecer na saída
const limpa = (texto) => String(texto).split(token).join('[token]');

async function chamar(metodo, caminho, params = {}) {
  const url = new URL(HOST + caminho);
  let body;
  if (metodo === 'GET') {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set('access_token', token);
  } else {
    body = new URLSearchParams({ ...params, access_token: token });
  }
  const res = await fetch(url, { method: metodo, body });
  const texto = await res.text();
  let json;
  try { json = JSON.parse(texto); } catch { json = { bruto: limpa(texto).slice(0, 300) }; }
  return { status: res.status, json };
}

const mostrar = (titulo, r) => console.log(`\n${titulo}\n  HTTP ${r.status}\n  ${limpa(JSON.stringify(r.json))}`);

// Diagnóstico seguro: só o tamanho e as 4 primeiras letras (um token do Instagram costuma começar com "IGAA")
console.log(`Token recebido: ${token.length} caracteres, começa com "${token.slice(0, 4)}"`);

// 1) Quem é a conta
console.log(`Caminho usado: ${viaFacebook ? 'login do Facebook (graph.facebook.com)' : 'login do Instagram (graph.instagram.com)'}`);
let igId;
if (viaFacebook && process.env.IG_ID) {
  // O ID da conta do Instagram foi informado (não é segredo): só confirma que o token enxerga a conta
  igId = process.env.IG_ID.replace(/\D/g, '');
  const c = await chamar('GET', `/${igId}`, { fields: 'id,username' });
  mostrar('1) Conta do Instagram informada', c);
  if (c.status !== 200) sair('\nO token não enxerga essa conta. Pare aqui e mande esta saída.');
} else if (viaFacebook) {
  // Com o login do Facebook, a conta do Instagram vem ligada a uma página do Facebook
  const paginas = await chamar('GET', '/me/accounts', { fields: 'name,instagram_business_account{id,username}' });
  mostrar('1) Páginas do Facebook e a conta do Instagram ligada a elas', paginas);
  igId = (paginas.json.data || []).map((p) => p.instagram_business_account?.id).find(Boolean);
  if (!igId) {
    // O token guarda a lista do que foi autorizado (páginas, contas do Instagram). Lê essa lista.
    const quem = await chamar('GET', '/me', { fields: 'id,name' });
    mostrar('1b) Quem é o token', quem);
    const perms = await chamar('GET', '/me/permissions');
    mostrar('1c) Permissões concedidas', perms);
    const dbg = await chamar('GET', '/debug_token', { input_token: token });
    mostrar('1d) O que o token pode acessar (debug_token)', dbg);
    const alvos = (dbg.json.data?.granular_scopes || []).flatMap((g) => g.target_ids || []);
    for (const id of [...new Set(alvos)]) {
      const c = await chamar('GET', `/${id}`, { fields: 'id,username,name,instagram_business_account{id,username}' });
      mostrar(`1e) Alvo autorizado ${id}`, c);
      if (c.json.username && !c.json.instagram_business_account) { igId = c.json.id; break; }
      if (c.json.instagram_business_account?.id) { igId = c.json.instagram_business_account.id; break; }
    }
  }
  if (!igId) sair('\nNão achei uma conta do Instagram ligada a uma página. Pare aqui e mande esta saída.');
} else {
  const eu = await chamar('GET', '/me', { fields: 'user_id,username,account_type' });
  mostrar('1) Conta', eu);
  if (eu.status !== 200) sair('\nO token não funcionou. Pare aqui e mande esta saída.');
  igId = eu.json.user_id || eu.json.id;
}

// 2) Quanto ainda pode publicar nas últimas 24 horas
const cota = await chamar('GET', `/${igId}/content_publishing_limit`, { fields: 'quota_usage,config' });
mostrar('2) Limite de publicações em 24 h', cota);

// 3) O agendamento nativo existe? Cria um contêiner (não publica) com um parâmetro de horário.
//    Se a API recusar o parâmetro, não há agendamento nativo.
const horario = Math.floor(Date.now() / 1000) + 3600 * 24;
const agendado = await chamar('POST', `/${igId}/media`, {
  image_url: imageUrl,
  caption: `${caption} (teste de agendamento)`,
  published: 'false',
  scheduled_publish_time: String(horario)
});
mostrar('3) Contêiner com horário de agendamento (nada é publicado neste passo)', agendado);

// 4) Contêiner normal
const normal = await chamar('POST', `/${igId}/media`, { image_url: imageUrl, caption });
mostrar('4) Contêiner normal (nada é publicado neste passo)', normal);

if (normal.status === 200 && normal.json.id) {
  // Espera o contêiner ficar pronto
  let estado = {};
  for (let i = 0; i < 10; i++) {
    estado = await chamar('GET', `/${normal.json.id}`, { fields: 'status_code' });
    if (estado.json.status_code === 'FINISHED' || estado.json.status_code === 'ERROR') break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  mostrar('5) Estado do contêiner', estado);

  if (modo === 'publicar' && estado.json.status_code === 'FINISHED') {
    const pub = await chamar('POST', `/${igId}/media_publish`, { creation_id: normal.json.id });
    mostrar('6) PUBLICADO', pub);
  } else {
    console.log('\n6) Não publicou (modo checar). Os contêineres criados expiram sozinhos em 24 horas.');
  }
}

console.log('\nFim. Mande esta saída inteira no chat. Ela não contém o token.');
