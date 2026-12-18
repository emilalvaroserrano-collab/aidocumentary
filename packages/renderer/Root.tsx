import React from 'react';import {Composition,registerRoot} from 'remotion';import {Documentary} from './Documentary.tsx';import {parseProject,frames} from '../timeline/index.ts';import sample from '../../projects/apollo11.json';
const project=parseProject(sample);
const Root=()=> <Composition id="Documentary" component={Documentary} defaultProps={{project}} durationInFrames={frames(project.duration,project.fps)} fps={project.fps} width={project.width} height={project.height} calculateMetadata={({props})=>{const p=parseProject(props.project);return {durationInFrames:frames(p.duration,p.fps),fps:p.fps,width:p.width,height:p.height,props:{...props,project:p}}}}/>;
registerRoot(Root);
