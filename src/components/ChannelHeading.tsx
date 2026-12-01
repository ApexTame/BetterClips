import type { Channel, Platform } from '~/types'
import { BadgeCheck, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getChannel } from '~/api/getChannel'

export default function ChannelHeading({ name, platform, kickName }: {
  name: string
  platform: Platform | 'all'
  kickName: string
}) {
  const [profile, setProfile] = useState<Channel | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const platforms: Platform[] = platform === 'all'
      ? ['twitch', 'kick']
      : [platform]
    for (const provider of platforms) {
      getChannel(provider, provider === 'kick'
        ? kickName || name
        : name, controller.signal)
        .then((profile) => {
          if (!controller.signal.aborted) {
            setProfile(current => current?.platform === platforms[0]
              ? current
              : profile)
          }
        })
        .catch(() => {})
    }
    return () => controller.abort()
  }, [name, platform, kickName])

  return (
    <div className="channel-heading">
      {profile?.avatar
        ? (
            <img
              className="channel-avatar"
              src={profile.avatar}
              alt=""
              width="48"
              height="48"
              title={`${profile.platform === 'twitch'
                ? 'Twitch'
                : 'Kick'} profile`}
            />
          )
        : <UserRound className="channel-avatar avatar-placeholder" size={48} />}
      <div className="channel-description">
        <h1>
          {profile?.name || name}
          {profile?.verified && (
            <BadgeCheck
              size={15}
              aria-label={`Verified on ${profile.platform === 'twitch'
                ? 'Twitch'
                : 'Kick'}`}
            />
          )}
        </h1>
        {profile?.bio && <p title={profile.bio}>{profile.bio}</p>}
      </div>
    </div>
  )
}
