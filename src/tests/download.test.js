import { describe, it, expect, vi } from 'vitest'
import { saveBlob } from '@/utils/download'

describe('saveBlob', () => {
  it('télécharge le fichier sous le nom donné puis libère l’adresse temporaire', () => {
    URL.createObjectURL = vi.fn(() => 'blob:fake')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    saveBlob(new Blob(['x']), 'Rapport.pdf')

    expect(click).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake')
    expect(document.querySelector('a[download]')).toBeNull()
    click.mockRestore()
  })
})
