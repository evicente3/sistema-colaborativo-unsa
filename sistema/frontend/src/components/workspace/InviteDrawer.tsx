import { useState } from 'react'
import { Check, Copy, Share2, X } from 'lucide-react'

export interface InviteMemberView {
  id: string
  displayName: string
  email: string | null
  avatarUrl: string | null
  initials: string
}

export interface InviteDrawerProps {
  projectName: string
  inviteCode: string
  members: InviteMemberView[]
  onClose: () => void
}

export function InviteDrawer({
  projectName,
  inviteCode,
  members,
  onClose,
}: InviteDrawerProps) {
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null)
  const inviteUrl = `${window.location.origin}/dashboard?invite=${encodeURIComponent(inviteCode)}`

  const copyText = async (value: string, target: 'code' | 'link') => {
    try {
      await navigator.clipboard?.writeText(value)
      setCopiedTarget(target)
      setTimeout(() => setCopiedTarget(null), 2000)
    } catch {
      setCopiedTarget(null)
    }
  }

  return (
    <>
      <button type="button" className="overlay" aria-label="Cerrar panel" onClick={onClose} />
      <aside className="side-panel" aria-label="Invitar al equipo">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">{projectName.toUpperCase()}</span>
            <h2>Invitar al equipo</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="panel-body invite-body">
          <p className="panel-intro">
            Comparte el código o enlace para que tus compañeros se unan al tablero.
          </p>

          <div className="invite-box">
            <span className="field-label">CÓDIGO DEL PROYECTO</span>
            <div className="code-row">
              <strong className="text-sm break-all">{inviteCode}</strong>
              <button
                type="button"
                className="copy-button"
                onClick={() => void copyText(inviteCode, 'code')}
              >
                {copiedTarget === 'code' ? <Check size={12} /> : <Copy size={12} />}
                {copiedTarget === 'code' ? 'Copiado' : 'Copiar código'}
              </button>
            </div>
            <p>Tu equipo puede ingresar este código en «Unirse a un proyecto».</p>
          </div>

          <div className="invite-box">
            <span className="field-label">ENLACE DE INVITACIÓN</span>
            <div className="code-row">
              <span className="invite-url">{inviteUrl}</span>
              <button
                type="button"
                className="copy-button"
                onClick={() => void copyText(inviteUrl, 'link')}
              >
                {copiedTarget === 'link' ? <Check size={12} /> : <Copy size={12} />}
                {copiedTarget === 'link' ? 'Copiado' : 'Copiar enlace'}
              </button>
            </div>
          </div>

          <div>
            <div className="member-heading">
              <h3>Integrantes</h3>
              <span>{members.length} personas</span>
            </div>
            <div className="member-list mt-3">
              {members.map((member) => (
                <div key={member.id} className="member-row">
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <span className="avatar">{member.initials}</span>
                  )}
                  <div className="min-w-0">
                    <div className="font-medium text-text-main">{member.displayName}</div>
                    {member.email && (
                      <div className="truncate text-[10px] text-text-muted">{member.email}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="share-note">
            <Share2 size={14} />
            <span>El enlace solo da acceso a este proyecto.</span>
          </div>
        </div>
      </aside>
    </>
  )
}
