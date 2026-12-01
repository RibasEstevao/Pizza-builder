/**
 * Consulta de CEP: ViaCEP, com a BrasilAPI como reserva se a primeira estiver fora do ar.
 * Ambas são gratuitas, públicas e liberam CORS.
 */
export interface CepAddress {
  street: string;
  district: string;
  city: string;
  state: string;
}

export class CepNotFoundError extends Error {}

export const cepDigits = (cep: string) => cep.replace(/\D/g, '');

async function viaCep(cep: string, signal?: AbortSignal): Promise<CepAddress> {
  const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal });
  if (!res.ok) throw new Error(`viacep ${res.status}`);
  const d = await res.json();
  if (d.erro) throw new CepNotFoundError(cep);
  return { street: d.logradouro ?? '', district: d.bairro ?? '', city: d.localidade ?? '', state: d.uf ?? '' };
}

async function brasilApi(cep: string, signal?: AbortSignal): Promise<CepAddress> {
  const res = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`, { signal });
  if (res.status === 404) throw new CepNotFoundError(cep);
  if (!res.ok) throw new Error(`brasilapi ${res.status}`);
  const d = await res.json();
  return { street: d.street ?? '', district: d.neighborhood ?? '', city: d.city ?? '', state: d.state ?? '' };
}

/** Lança CepNotFoundError para CEP inexistente; outros erros significam falha de rede. */
export async function lookupCep(raw: string, signal?: AbortSignal): Promise<CepAddress> {
  const cep = cepDigits(raw);
  if (cep.length !== 8) throw new CepNotFoundError(raw);
  try {
    return await viaCep(cep, signal);
  } catch (err) {
    if (err instanceof CepNotFoundError || signal?.aborted) throw err;
    return brasilApi(cep, signal);
  }
}
