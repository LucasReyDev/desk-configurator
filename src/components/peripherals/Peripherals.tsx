import { useShallow } from 'zustand/react/shallow'
import { useSetupStore } from '../../store/useSetupStore'
import type { HueId } from '../../store/useSetupStore'
import { HUE_IDS } from '../../data/catalog'
import { wallZ } from '../../utils/room'
import { Movable } from './Movable'
import { Monitor } from './Monitor'
import { MacBook } from './MacBook'
import { AudioInterface } from './AudioInterface'
import { YamahaAG03 } from './YamahaAG03'
import { PlayStation5 } from './PlayStation5'
import { StreamDeck } from './StreamDeck'
import { Keyboard } from './Keyboard'
import { Mouse } from './Mouse'
import { Dock } from './Dock'
import { Phone } from './Phone'
import { Chair } from './Chair'
import { Xeneon } from './Xeneon'
import { Speaker } from './Speakers'
import { HueBar, HueWallBounce } from './HueBar'

/** Everything that sits on, around or behind the plate. */
/** The audio interface picked in the config, in the URX44 slot. */
function AudioInterfaceModel() {
  const model = useSetupStore((s) => s.config.audioInterface)
  if (model === 'ag03White') return <YamahaAG03 />
  return <AudioInterface white={model === 'urx44White'} />
}

export function Peripherals() {
  const { width, depth, height, wallGap, speakersOn } = useSetupStore(
    useShallow((s) => ({
      width: s.config.width,
      depth: s.config.depth,
      height: s.config.height,
      wallGap: s.config.wallGap,
      speakersOn: s.config.speakersOn,
    })),
  )
  return (
    <>
      {/* plate-local frame: y = 0 is the top surface, so items follow the height slider */}
      <group position={[0, height, 0]}>
        <Movable id="monitor">
          <Monitor />
        </Movable>
        <Movable id="macbook">
          <MacBook />
        </Movable>
        <Movable id="urx44">
          <AudioInterfaceModel />
        </Movable>
        <Movable id="streamdeck">
          <StreamDeck />
        </Movable>
        <Movable id="ps5">
          <PlayStation5 />
        </Movable>
        <Movable id="keyboard">
          <Keyboard />
        </Movable>
        <Movable id="mouse">
          <Mouse />
        </Movable>
        <Movable id="dock">
          <Dock />
        </Movable>
        <Movable id="iphone">
          <Phone />
        </Movable>
        <Movable id="xeneon1">
          <Xeneon index={0} />
        </Movable>
        <Movable id="xeneon2">
          <Xeneon index={1} />
        </Movable>
        {HUE_IDS.map((id) => (
          <Movable key={id} id={id}>
            <HueBar id={id as HueId} />
          </Movable>
        ))}
      </group>

      {/* floor stands, in world space */}
      {speakersOn && (
        <>
          <Movable id="speakerL">
            <Speaker />
          </Movable>
          <Movable id="speakerR">
            <Speaker />
          </Movable>
        </>
      )}

      <Movable id="chair">
        <Chair />
      </Movable>

      <HueWallBounce z={wallZ(depth, wallGap)} y={height + 0.35} width={Math.min(1.8, width)} />
    </>
  )
}
