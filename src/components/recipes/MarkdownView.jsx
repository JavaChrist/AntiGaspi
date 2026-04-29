import { useMemo } from 'react'
import { cn } from '../../lib/utils.js'

/**
 * Renderer markdown léger sans dépendance externe.
 *
 * Supporte volontairement un sous-ensemble du markdown — exactement ce que
 * l'Edge Function generate-recipes produit :
 *   - # / ## / ###   (headings)
 *   - - / *          (listes à puces)
 *   - 1. 2. 3.       (listes ordonnées)
 *   - **bold**       inline
 *   - *italic*       inline
 *   - paragraphes    (ligne vide = séparateur)
 *
 * Avantages vs react-markdown :
 *   - 0 KB de dépendance ajoutée au bundle
 *   - Aucun risque XSS (on n'injecte JAMAIS de HTML)
 *   - Strictement contrôlé (l'Edge Function valide la sortie Mistral)
 */

/**
 * @typedef {{type: 'h1'|'h2'|'h3', text: string}} HeadingBlock
 * @typedef {{type: 'p', text: string}} ParagraphBlock
 * @typedef {{type: 'ul'|'ol', items: string[]}} ListBlock
 * @typedef {HeadingBlock | ParagraphBlock | ListBlock} Block
 */

/** @returns {Block[]} */
function parseMarkdown(md) {
  const lines = (md || '').split('\n')
  /** @type {Block[]} */
  const blocks = []
  /** @type {ListBlock|null} */
  let currentList = null

  const pushList = () => {
    if (currentList) {
      blocks.push(currentList)
      currentList = null
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '')

    if (!line.trim()) {
      pushList()
      continue
    }

    const h3 = /^###\s+(.+)$/.exec(line)
    const h2 = /^##\s+(.+)$/.exec(line)
    const h1 = /^#\s+(.+)$/.exec(line)
    const ul = /^\s*[-*]\s+(.+)$/.exec(line)
    const ol = /^\s*\d+\.\s+(.+)$/.exec(line)

    if (h1 || h2 || h3) {
      pushList()
      const match = h1 || h2 || h3
      blocks.push({
        type: h1 ? 'h1' : h2 ? 'h2' : 'h3',
        text: match[1].trim(),
      })
    } else if (ul) {
      if (!currentList || currentList.type !== 'ul') {
        pushList()
        currentList = { type: 'ul', items: [] }
      }
      currentList.items.push(ul[1].trim())
    } else if (ol) {
      if (!currentList || currentList.type !== 'ol') {
        pushList()
        currentList = { type: 'ol', items: [] }
      }
      currentList.items.push(ol[1].trim())
    } else {
      pushList()
      blocks.push({ type: 'p', text: line.trim() })
    }
  }
  pushList()
  return blocks
}

/**
 * Parse les **gras** et *italiques* en segments React.
 * @param {string} text
 */
function renderInline(text) {
  const segments = []
  const re = /(\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)/g
  let lastIndex = 0
  let match
  let i = 0

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push(text.slice(lastIndex, match.index))
    }
    if (match[2]) {
      segments.push(
        <strong key={`b-${i++}`} className="font-semibold text-gray-900 dark:text-white">
          {match[2]}
        </strong>,
      )
    } else if (match[3]) {
      segments.push(
        <em key={`i-${i++}`} className="italic">
          {match[3]}
        </em>,
      )
    }
    lastIndex = re.lastIndex
  }
  if (lastIndex < text.length) {
    segments.push(text.slice(lastIndex))
  }
  return segments
}

export default function MarkdownView({ source, className }) {
  const blocks = useMemo(() => parseMarkdown(source), [source])

  return (
    <div className={cn('space-y-4 text-gray-700 dark:text-gray-300 leading-relaxed', className)}>
      {blocks.map((block, idx) => {
        if (block.type === 'h1') {
          return (
            <h2
              key={idx}
              className="text-2xl font-bold text-gray-900 dark:text-white mt-2"
            >
              {renderInline(block.text)}
            </h2>
          )
        }
        if (block.type === 'h2') {
          return (
            <h3
              key={idx}
              className="text-xl font-semibold text-gray-900 dark:text-white mt-4 flex items-center gap-2"
            >
              <span className="w-1 h-5 bg-brand-500 rounded-full" aria-hidden="true" />
              {renderInline(block.text)}
            </h3>
          )
        }
        if (block.type === 'h3') {
          return (
            <h4
              key={idx}
              className="text-base font-semibold text-gray-900 dark:text-white mt-2"
            >
              {renderInline(block.text)}
            </h4>
          )
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc list-outside pl-6 space-y-1">
              {block.items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal list-outside pl-6 space-y-2">
              {block.items.map((item, i) => (
                <li key={i} className="pl-1">
                  {renderInline(item)}
                </li>
              ))}
            </ol>
          )
        }
        return (
          <p key={idx} className="leading-relaxed">
            {renderInline(block.text)}
          </p>
        )
      })}
    </div>
  )
}
