// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ProductCard from './ProductCard.jsx'

const baseProduct = {
  id: 'p1',
  name: 'Yaourt nature',
  brand: 'Bio Village',
  quantity: 1,
  unit: 'piece',
  image_url: null,
  expiry_date: '2026-05-01',
}

describe('ProductCard', () => {
  it('rend un produit urgent avec le badge "Périme demain" et l\'icône AlertTriangle', () => {
    const product = {
      ...baseProduct,
      dlcStatus: 'urgent',
      daysUntilExpiry: 1,
    }

    const { container } = render(<ProductCard product={product} />)

    expect(screen.getByText('Yaourt nature')).toBeTruthy()
    expect(screen.getByText('Bio Village')).toBeTruthy()
    expect(screen.getByText('Périme demain')).toBeTruthy()

    const badge = screen.getByTestId('dlc-badge')
    expect(badge.className).toContain('bg-dlc-urgent')

    expect(container.querySelector('[data-testid="expired-overlay"]')).toBeNull()
  })

  it('rend un produit ok avec une date au format DD/MM et la bonne couleur', () => {
    const product = {
      ...baseProduct,
      dlcStatus: 'ok',
      daysUntilExpiry: 12,
      expiry_date: '2026-05-09',
    }

    render(<ProductCard product={product} />)

    const badge = screen.getByTestId('dlc-badge')
    expect(badge.className).toContain('bg-dlc-ok')
    expect(badge.textContent).toMatch(/Le 09\/05/)
  })

  it('affiche l\'overlay "Périmé" quand daysUntilExpiry est négatif', () => {
    const product = {
      ...baseProduct,
      dlcStatus: 'urgent',
      daysUntilExpiry: -3,
    }

    render(<ProductCard product={product} />)

    const overlay = screen.getByTestId('expired-overlay')
    expect(overlay).toBeTruthy()
    expect(overlay.textContent).toMatch(/périmé/i)
  })

  it('appelle onEdit, onConsume et onDispose avec le produit au clic', () => {
    const onEdit = vi.fn()
    const onConsume = vi.fn()
    const onDispose = vi.fn()
    const product = {
      ...baseProduct,
      dlcStatus: 'warning',
      daysUntilExpiry: 3,
    }

    render(
      <ProductCard
        product={product}
        onEdit={onEdit}
        onConsume={onConsume}
        onDispose={onDispose}
      />,
    )

    fireEvent.click(screen.getByLabelText('Modifier Yaourt nature'))
    fireEvent.click(
      screen.getByLabelText('Marquer Yaourt nature comme consommé'),
    )
    fireEvent.click(
      screen.getByLabelText('Marquer Yaourt nature comme jeté'),
    )

    expect(onEdit).toHaveBeenCalledWith(product)
    expect(onConsume).toHaveBeenCalledWith(product)
    expect(onDispose).toHaveBeenCalledWith(product)
  })
})
