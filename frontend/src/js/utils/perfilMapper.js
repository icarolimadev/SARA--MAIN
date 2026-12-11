/** Converte a ficha pública camelCase da API para os nomes usados na página nutricionista. */
export function mapearPerfilNutricionista(ficha) {
  const perfil = ficha?.perfilNutricionista ?? ficha?.perfil_nutricionista ?? {};
  return {
    id: ficha?.id,
    nomeNutri: ficha?.nomeCompleto ?? ficha?.nome_completo ?? '',
    nomeSocial: ficha?.nomeSocial ?? ficha?.nome_social ?? '',
    telefone: perfil.telefone ?? '',
    emailPessoal: perfil.emailPessoal ?? perfil.email_pessoal ?? '',
    CPF: perfil.cpf ?? '',
    dataNascimento: ficha?.nascimento ?? '',
    CRN: perfil.crn ?? '',
    campusdeatuaçao: perfil.campusCodigo ?? perfil.campus_codigo ?? '',
    cargoFunçao: perfil.cargo ?? '',
    matriculaSiape: perfil.siape ?? '',
    emailInstitucional: ficha?.emailInstitucional ?? ficha?.email_institucional ?? '',
    fotoUrl: ficha?.fotoUrl ?? ficha?.foto_url ?? null,
  };
}
