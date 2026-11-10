import { toast } from 'sonner'
import { useOnline } from '~/hooks/use-online'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Button, type ButtonProps } from './Button'

/**
 * A button whose action needs the network (01 §11). Offline it looks disabled and a tap explains why,
 * instead of failing silently.
 */
export function OnlineButton({ onClick, className, ...rest }: ButtonProps) {
  const online = useOnline()
  const t = useT()
  if (online) return <Button onClick={onClick} className={className} {...rest} />
  return (
    <Button
      {...rest}
      aria-disabled
      className={cn('cursor-not-allowed opacity-50', className)}
      onClick={() => toast(t('state.needsNetwork'), { id: 'needs-network' })}
    />
  )
}
