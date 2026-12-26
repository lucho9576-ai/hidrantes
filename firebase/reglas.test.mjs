import {initializeTestEnvironment as I,assertFails as F,assertSucceeds as S} from '@firebase/rules-unit-testing';import fs from 'fs';
import {doc,setDoc,getDoc,getDocs,collection,deleteDoc,updateDoc} from 'firebase/firestore';
const e=await I({projectId:'demo-reglas',firestore:{host:'127.0.0.1',port:8085,rules:fs.readFileSync(new URL('firestore.rules',import.meta.url),'utf8')}});
await e.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'admins/jefe'),{activo:true}));
const h={id:'a',lat:2.4,lng:-76.6,estado:'funcional',acceso:'publico',actualizado:1,borrado:false};
const anon=e.unauthenticatedContext().firestore(),otro=e.authenticatedContext('otro').firestore(),jefe=e.authenticatedContext('jefe').firestore();
for(const d of[anon,otro]){await F(setDoc(doc(d,'hidrantes/a'),h));await F(setDoc(doc(d,'config/general'),{tanqueGal:5}));await F(setDoc(doc(d,'admins/otro'),{activo:true}));}
await S(setDoc(doc(jefe,'hidrantes/a'),h));await S(setDoc(doc(jefe,'config/general'),{tanqueGal:1000}));
for(const d of[anon,otro]){await S(getDocs(collection(d,'hidrantes')));await S(getDoc(doc(d,'config/general')));await F(updateDoc(doc(d,'hidrantes/a'),{estado:'nofuncional'}));await F(deleteDoc(doc(d,'hidrantes/a')));await F(getDoc(doc(d,'admins/jefe')));}
await F(getDocs(collection(jefe,'admins')));await F(setDoc(doc(jefe,'admins/otro'),{activo:true}));await F(deleteDoc(doc(jefe,'hidrantes/a')));
await F(setDoc(doc(jefe,'hidrantes/b'),h));await F(setDoc(doc(jefe,'hidrantes/a'),{...h,lat:200}));await F(setDoc(doc(jefe,'hidrantes/a'),{...h,x:1}));await F(setDoc(doc(jefe,'config/general'),{tanqueGal:-1}));await F(setDoc(doc(jefe,'otra/a'),{x:1}));
console.log('reglas ok');await e.cleanup();process.exit(0);
