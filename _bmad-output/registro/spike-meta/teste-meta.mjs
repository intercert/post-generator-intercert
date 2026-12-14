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

const HOST = 'https://graph.instagram.com';
const token = process.env.IG_TOKEN;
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

// 1) Quem é a conta
const eu = await chamar('GET', '/me', { fields: 'user_id,username,account_type' });
mostrar('1) Conta', eu);
if (eu.status !== 200) sair('\nO token não funcionou. Pare aqui e mande esta saída.');
const igId = eu.json.user_id || eu.json.id;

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
