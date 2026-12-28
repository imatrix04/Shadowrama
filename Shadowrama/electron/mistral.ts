/**
 * Particularités de l'API Mistral par rapport au format « chat completions »
 * d'OpenAI. Module pur (aucun accès à Electron ni à Node), donc testable.
 *
 * Quand un modèle Mistral réfléchit, `content` n'est plus une chaîne mais une
 * liste de morceaux (`thinking` puis `text`), et la réflexion doit être renvoyée
 * au tour suivant de la boucle d'outils.
 */

export interface ThinkingBlock {
  type: 'thinking'
  thinking: unknown[]
  signature?: string
}

type Rec = Record<string, unknown>
const asRec = (value: unknown): Rec =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Rec : {}

/**
 * Ajoute un fragment de `delta.content` (chaîne ou liste de morceaux) à la
 * réflexion en cours et rend le texte destiné à l'utilisateur.
 */
export function readContent(content: unknown, thinking: ThinkingBlock): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let text = ''
  for (const raw of content) {
    const chunk = asRec(raw)
    if (chunk.type === 'text' && typeof chunk.text === 'string') text += chunk.text
    if (chunk.type !== 'thinking') continue
    if (typeof chunk.signature === 'string') thinking.signature = chunk.signature
    for (const part of Array.isArray(chunk.thinking) ? chunk.thinking : []) {
      const next = asRec(part)
      const last = asRec(thinking.thinking.at(-1))
      // Les fragments de texte successifs sont recollés en un seul.
      if (next.type === 'text' && last.type === 'text') last.text = String(last.text ?? '') + String(next.text ?? '')
      else thinking.thinking.push({ ...next })
    }
  }
  return text
}

/**
 * `content` d'un message assistant renvoyé au modèle. Sans réflexion au format
 * Mistral (liste), on garde la chaîne attendue par les autres fournisseurs.
 */
export function assistantContent(blocks: { type: string }[], text: string): unknown {
  const thought = blocks.find(b => b.type === 'thinking' && Array.isArray((b as ThinkingBlock).thinking))
  if (!thought) return text || null
  return [thought, ...(text ? [{ type: 'text', text }] : [])]
}
