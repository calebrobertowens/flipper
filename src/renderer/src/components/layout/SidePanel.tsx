import React from 'react'
import { useStore } from '../../store'
import { ChannelSelector } from '../controls/ChannelSelector'
import { ExposureGamma } from '../controls/ExposureGamma'
import { ColorCorrection } from '../controls/ColorCorrection'
import { LUTControl } from '../controls/LUTControl'
import { MetadataPanel } from '../panels/MetadataPanel'
import { FileInfoPanel } from '../panels/FileInfoPanel'

export function SidePanel() {
  const { sidePanelOpen, sidePanelTab, setSidePanelTab } = useStore()

  return (
    <div className={`side-panel${sidePanelOpen ? '' : ' collapsed'}`}>
      <div className="side-panel-tabs">
        <div
          className={`side-panel-tab${sidePanelTab === 'channels' ? ' active' : ''}`}
          onClick={() => setSidePanelTab('channels')}
        >Channels</div>
        <div
          className={`side-panel-tab${sidePanelTab === 'metadata' ? ' active' : ''}`}
          onClick={() => setSidePanelTab('metadata')}
        >EXIF</div>
        <div
          className={`side-panel-tab${sidePanelTab === 'fileinfo' ? ' active' : ''}`}
          onClick={() => setSidePanelTab('fileinfo')}
        >Info</div>
      </div>

      <div className="side-panel-content">
        {sidePanelTab === 'channels' && (
          <>
            <ChannelSelector />
            <div style={{ height: 16 }} />
            <ExposureGamma />
            <div style={{ height: 16 }} />
            <ColorCorrection />
            <div style={{ height: 16 }} />
            <LUTControl />
          </>
        )}
        {sidePanelTab === 'metadata' && <MetadataPanel />}
        {sidePanelTab === 'fileinfo' && <FileInfoPanel />}
      </div>
    </div>
  )
}
