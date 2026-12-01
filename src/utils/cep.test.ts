import { afterEach, describe, expect, it, vi } from 'vitest';
import { CepNotFoundError, lookupCep } from './cep';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('lookupCep', () => {
  it('converte a resposta do ViaCEP', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ logradouro: 'Rua XV de Novembro', bairro: 'Centro', localidade: 'Blumenau', uf: 'SC' })));
    await expect(lookupCep('89010-000')).resolves.toEqual({ street: 'Rua XV de Novembro', district: 'Centro', city: 'Blumenau', state: 'SC' });
  });

  it('CEP inexistente vira CepNotFoundError', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ erro: true })));
    await expect(lookupCep('00000-000')).rejects.toBeInstanceOf(CepNotFoundError);
  });

  it('usa a BrasilAPI quando o ViaCEP falha', async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => json({ street: 'Rua A', neighborhood: 'Bairro B', city: 'Cidade C', state: 'SC' }));
    vi.stubGlobal('fetch', f);
    await expect(lookupCep('89010000')).resolves.toEqual({ street: 'Rua A', district: 'Bairro B', city: 'Cidade C', state: 'SC' });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('CEP incompleto não consulta a rede', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await expect(lookupCep('8901')).rejects.toBeInstanceOf(CepNotFoundError);
    expect(f).not.toHaveBeenCalled();
  });
});
