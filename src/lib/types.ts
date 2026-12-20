export type Difficulty=1|2|3; export type EngineMode='local'|'llm';
export interface ConceptNode {id:string; courseId:string; title:string; summary:string; difficulty:Difficulty; prerequisiteIds:string[]; keyTerms:string[]; remediationTip:string}
export interface DiagnosticQuestion {id:string; conceptId:string; prompt:string; options:string[]; correctIndex:number; explanation:string; kind:'diagnostic'|'verification'}
