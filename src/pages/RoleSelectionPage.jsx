import { useState } from 'react'
import { createUserProfile, getUserProfile } from '../services/api.js'
import { Brand, Icon } from '../components/Icons.jsx'

const roles = [
  {
    id: 'teacher',
    title: 'Profesor',
    description: 'Crea asignaturas, comparte prácticas y evalúa a los alumnos.',
  },
  {
    id: 'student',
    title: 'Estudiante',
    description: 'Accede a los ejercicios del curso, entrega tareas y consulta correcciones.',
  },
]

function RoleSelectionPage({ token, initialFullName, needsSignup, onRoleSelected }) {
  const [savingRole, setSavingRole] = useState(null)
  const [error, setError] = useState('')
  const [fullName, setFullName] = useState(initialFullName || '')

  async function chooseRole(role) {
    const normalizedName = fullName.trim()
    if (!normalizedName || normalizedName.length > 150) {
      setError('Por favor indica un nombre válido (entre 1 y 150 caracteres).')
      return
    }

    setSavingRole(role)
    setError('')

    try {
      let profile
      try {
        profile = await createUserProfile(token, role, normalizedName)
      } catch (requestError) {
        if (requestError.status !== 409) throw requestError

        const response = await getUserProfile(token)
        profile = response?.user || response
        if (!profile?.role) {
          throw new Error('El perfil ya existe sin rol asignado. Contacta al administrador.')
        }
      }

      onRoleSelected(profile?.user || profile)
    } catch (requestError) {
      setError(requestError.message || 'No fue posible completar la configuración. Inténtalo de nuevo.')
      setSavingRole(null)
    }
  }

  return (
    <div className="min-h-screen bg-[#0b0d12] text-[#eef0f5]">
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-6 sm:px-10">
        <header className="flex h-20 shrink-0 items-center justify-between border-b border-[rgba(238,240,245,0.06)]">
          <Brand />
          <span className="text-xs text-[#7a8296]">Configuración inicial</span>
        </header>

        <main className="flex flex-1 flex-col justify-center py-12">
          <div className="max-w-xl">
            <h1 className="text-3xl font-medium tracking-tight text-[#eef0f5] sm:text-4xl">
              Configura tu cuenta
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#a3a9b8]">
              Introduce tu nombre y selecciona tu función en la plataforma.
            </p>
          </div>

          <div className="mt-8 max-w-xl">
            <label htmlFor="full-name" className="block text-xs font-medium text-[#a3a9b8]">
              Nombre completo
            </label>
            <input
              id="full-name"
              type="text"
              autoComplete="name"
              maxLength={150}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={Boolean(savingRole)}
              placeholder="Ej. Alex Valero"
              className="mt-2 w-full rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-4 py-2.5 text-sm text-[#eef0f5] placeholder-[#7a8296] outline-none transition-colors focus:border-[rgba(238,240,245,0.25)] disabled:opacity-50"
            />
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {roles.map((role) => {
              const isSelected = savingRole === role.id
              return (
                <button
                  key={role.id}
                  type="button"
                  disabled={Boolean(savingRole) || !needsSignup}
                  onClick={() => chooseRole(role.id)}
                  className={`rounded-xl border p-6 text-left transition-colors ${
                    isSelected
                      ? 'border-[#eef0f5] bg-[#171c26]'
                      : 'border-[rgba(238,240,245,0.08)] bg-[#11141c] hover:border-[rgba(238,240,245,0.18)] hover:bg-[#171c26]'
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <h2 className="text-base font-medium text-[#eef0f5]">
                    {role.title}
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-[#a3a9b8]">
                    {role.description}
                  </p>

                  <div className="mt-6 flex items-center justify-between border-t border-[rgba(238,240,245,0.06)] pt-3 text-xs text-[#7a8296]">
                    <span>{isSelected ? 'Guardando...' : 'Elegir'}</span>
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </div>
                </button>
              )
            })}
          </div>

          {!needsSignup && (
            <div className="mt-6 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4 text-xs text-[#a3a9b8]">
              <div className="flex items-center gap-2 text-[#7a8296]">
                <Icon name="alert" className="h-3.5 w-3.5" />
                <span>Perfil existente</span>
              </div>
              <p className="mt-1">Tu usuario ya fue registrado previamente sin un rol específico. Contacta al administrador para asignarle un rol.</p>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-500/20 bg-red-950/20 p-4 text-xs text-red-300">
              {error}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default RoleSelectionPage
