
import { Image } from 'react-native'
import perfil1 from '../assets/perfil1.jpeg'
import perfil2 from '../assets/perfil2.jpeg'
import perfil3 from '../assets/perfil3.jpeg'
import perfil4 from '../assets/perfil4.jpeg'
import perfil5 from '../assets/perfil5.jpeg'
import duo from '../assets/duo.png'
import { useStore } from '../store/useStore'

export const PROFILE_CHARACTERS = [
  { id: 'perfil1', label: 'Tatupeba', image: perfil1, tone: 'tonho' },
  { id: 'perfil2', label: 'Yurumi', image: perfil2, tone: 'catia' },
  { id: 'perfil3', label: 'Curumim', image: perfil3, tone: 'marcos' },
  { id: 'perfil4', label: 'Pitanga', image: perfil4, tone: 'catia' },
  { id: 'perfil5', label: 'Sarueka', image: perfil5, tone: 'sarue' },
  { id: 'perfil6', label: 'Sarueka Prime', image: duo, tone: 'sarue' },
]


export const COMPANION_ROLE = {
  tonho: 'anima o ritmo da loja',
  catia: 'revisa com calma',
  marcos: 'confere os detalhes',
  sarue: 'deixa a jornada mais leve',
}

export function characterByAvatarId(avatarId) {
  const ch = PROFILE_CHARACTERS.find((c) => c.id === avatarId) || PROFILE_CHARACTERS[0]
  return { ...ch, role: COMPANION_ROLE[ch.tone] || COMPANION_ROLE.tonho }
}

export function useProfileCompanion() {
  const avatarId = useStore((s) => s.avatarId) || 'perfil1'
  const ch = characterByAvatarId(avatarId)
  return {
    avatarId: ch.id,
    label: ch.label,
    image: ch.image,
    narrativeTone: ch.tone,
    role: ch.role,
  }
}

export function companionLine(profileLabel, narrativeText) {
  return `${profileLabel} está com você. ${narrativeText}`
}
