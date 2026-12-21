export type KotahiUser = { id?: string; username?: string }

export type WaxUser = {
  userId: string
  username: string
}

export const toWaxUser = (user: KotahiUser = {}): WaxUser => ({
  userId: user.id || '-',
  username: user.username || 'demo',
})
