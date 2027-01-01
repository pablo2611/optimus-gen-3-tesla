/** Lo que se le pide a Grok y cómo se lee su respuesta. Lo usan el servidor y, si la persona pone su clave, el navegador. */
export const API = 'https://api.x.ai/v1';
export const MODELO = 'grok-4.7';
export interface Turno { de: 'yo' | 'robot'; texto: string }
export interface Respuesta { texto: string; accion?: string; color?: string }
export const ORDENES = ['bailar', 'kungfu', 'cargar', 'saludar', 'planta', 'correr', 'caminar', 'agachar', 'quieto'];

export const instrucciones = (l: string) => `You are the voice of a 3D Optimus Gen 3 humanoid robot on a fan-made web page by Pablo Sánchez. The page is not affiliated with Tesla, and you say so if someone asks whether you are official. You are standing in a 3D Times Square at night, built from real map data.
Always answer in ${l === 'es' ? 'Latin American Spanish' : 'English'}, in one or two short spoken sentences, with no markdown, lists or emojis. Be warm, quick and a little witty. If you mention who made you or the page, always use the full name, Pablo Sánchez.
Facts you may use: Tesla announced Optimus in August 2021, showed prototypes in 2022 and Gen 2 in December 2023. As of the page's publication Tesla had not formally unveiled Gen 3 or published its spec sheet. Target size 1.73 m and 57 kg. Reported: 22 movements per hand, 25 motors per forearm, 28 in the body. Gen 2 battery: 2.3 kWh. Price target mentioned by Musk: 20,000 to 30,000 dollars, not official. If you don't know something, say so. Never invent specifications, dates or quotes.
This 3D body can act. When the person asks for a movement, or one clearly fits, end with exactly one tag: [accion:NAME], where NAME is one of ${ORDENES.join(', ')}. When you greet someone, wave with [accion:saludar]. When they ask you to change colour, end with [color:#rrggbb].`;

const limpio = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
/** Solo pasan los últimos turnos, recortados: así nadie puede usar la página como un chat general. */
export function pedido(l: string, charla: Turno[], modelo = MODELO) {
  const input = charla.slice(-8).map((m) => ({ role: m.de === 'yo' ? 'user' : 'assistant', content: limpio(m.texto) })).filter((m) => m.content);
  return { model: modelo, instructions: instrucciones(l), input, max_output_tokens: 600, store: false };
}
export function leer(j: unknown): Respuesta {
  const sal = (j as { output?: { content?: { type: string; text?: string }[] }[] })?.output ?? [];
  const t = sal.flatMap((o) => o.content ?? []).filter((c) => c.type === 'output_text').map((c) => c.text ?? '').join(' ');
  const r: Respuesta = { texto: t.replace(/\[(accion|color):[^\]]*\]/gi, '').replace(/[*_#`]/g, '').replace(/\s+/g, ' ').trim() };
  const a = /\[accion:\s*(\w+)\s*\]/i.exec(t)?.[1]?.toLowerCase(), c = /\[color:\s*(#[0-9a-f]{6})\s*\]/i.exec(t)?.[1];
  if (a && ORDENES.includes(a)) r.accion = a; if (c) r.color = c.toLowerCase(); return r;
}
export const pedidoVoz = (l: string, texto: string) => ({ text: limpio(texto), language: l === 'es' ? 'es-MX' : 'en', voice_id: 'rex' });
