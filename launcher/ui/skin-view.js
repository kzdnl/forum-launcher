(()=>{var Mf=0,Kl=1,bf=2;var yh=1,wf=2,En=3,un=0,Ie=1,ye=2;var Vn=0,Hn=1,Ql=2,tc=3,ec=4,gi=5,zn=100,Sf=101,Ef=102,nc=103,ic=104,qo=200,$n=201,Af=202,Tf=203,Pr=204,ts=205,Rf=206,Cf=207,Pf=208,If=209,Lf=210,Uf=0,Df=1,Of=2,oo=3,Nf=4,Ff=5,zf=6,kf=7,_h=0,Bf=1,Vf=2,Gn=0,Hf=1,Gf=2,Wf=3,Yo=4,Xf=5,vh=300,Wi=301,Xi=302,lo=303,co=304,Ir=306,qn=1e3,on=1001,ys=1002,te=1003,sc=1004;var ms=1005;var we=1006,qf=1007;var ci=1008;var Wn=1009,Yf=1010,$f=1011,$o=1012,Mh=1013,kn=1014,Bn=1015,_s=1016,bh=1017,wh=1018,ai=1020,Zf=1021,je=1023,Jf=1024,jf=1025,oi=1026,qi=1027,Kf=1028,Sh=1029,Qf=1030,Eh=1031,Ah=1033,Ia=33776,La=33777,Ua=33778,Da=33779,rc=35840,ac=35841,oc=35842,lc=35843,td=36196,cc=37492,hc=37496,uc=37808,fc=37809,dc=37810,pc=37811,mc=37812,gc=37813,xc=37814,yc=37815,_c=37816,vc=37817,Mc=37818,bc=37819,wc=37820,Sc=37821,Oa=36492,Ec=36494,Ac=36495,ed=36283,Tc=36284,Rc=36285,Cc=36286;var dr=2300,pr=2301,Na=2302,Pc=2400,Ic=2401,Lc=2402;var Th=3e3,li=3001,nd=3200,id=3201,Rh=0,sd=1,en="",ie="srgb",fn="srgb-linear",Lr="display-p3";var Fa=7680;var rd=519,ad=512,od=513,ld=514,cd=515,hd=516,ud=517,fd=518,dd=519,ho=35044,Ch=35048;var Uc="300 es",uo=1035,Rn=2e3,mr=2001,Yn=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){if(this._listeners===void 0)return!1;let n=this._listeners;return n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){if(this._listeners===void 0)return;let s=this._listeners[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){if(this._listeners===void 0)return;let n=this._listeners[t.type];if(n!==void 0){t.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},Ce=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var za=Math.PI/180,fo=180/Math.PI;function Xn(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Ce[i&255]+Ce[i>>8&255]+Ce[i>>16&255]+Ce[i>>24&255]+"-"+Ce[t&255]+Ce[t>>8&255]+"-"+Ce[t>>16&15|64]+Ce[t>>24&255]+"-"+Ce[e&63|128]+Ce[e>>8&255]+"-"+Ce[e>>16&255]+Ce[e>>24&255]+Ce[n&255]+Ce[n>>8&255]+Ce[n>>16&255]+Ce[n>>24&255]).toLowerCase()}function Fe(i,t,e){return Math.max(t,Math.min(e,i))}function pd(i,t){return(i%t+t)%t}function ka(i,t,e){return(1-e)*i+e*t}function Dc(i){return(i&i-1)===0&&i!==0}function po(i){return Math.pow(2,Math.floor(Math.log(i)/Math.LN2))}function Tn(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("Invalid component type.")}}function Kt(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("Invalid component type.")}}var Ht=class i{constructor(t=0,e=0){i.prototype.isVector2=!0,this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Math.max(t.x,Math.min(e.x,this.x)),this.y=Math.max(t.y,Math.min(e.y,this.y)),this}clampScalar(t,e){return this.x=Math.max(t,Math.min(e,this.x)),this.y=Math.max(t,Math.min(e,this.y)),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(t,Math.min(e,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Fe(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Nt=class i{constructor(t,e,n,s,r,a,o,l,c){i.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c)}set(t,e,n,s,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],u=n[7],f=n[2],d=n[5],g=n[8],x=s[0],m=s[3],p=s[6],M=s[1],y=s[4],b=s[7],w=s[2],R=s[5],A=s[8];return r[0]=a*x+o*M+l*w,r[3]=a*m+o*y+l*R,r[6]=a*p+o*b+l*A,r[1]=c*x+h*M+u*w,r[4]=c*m+h*y+u*R,r[7]=c*p+h*b+u*A,r[2]=f*x+d*M+g*w,r[5]=f*m+d*y+g*R,r[8]=f*p+d*b+g*A,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=h*a-o*c,f=o*l-h*r,d=c*r-a*l,g=e*u+n*f+s*d;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return t[0]=u*x,t[1]=(s*c-h*n)*x,t[2]=(o*n-s*a)*x,t[3]=f*x,t[4]=(h*e-s*l)*x,t[5]=(s*r-o*e)*x,t[6]=d*x,t[7]=(n*l-c*e)*x,t[8]=(a*e-n*r)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return this.premultiply(Ba.makeScale(t,e)),this}rotate(t){return this.premultiply(Ba.makeRotation(-t)),this}translate(t,e){return this.premultiply(Ba.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}},Ba=new Nt;function Ph(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}function gr(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function md(){let i=gr("canvas");return i.style.display="block",i}var Oc={};function gs(i){i in Oc||(Oc[i]=!0,console.warn(i))}function Hi(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function Va(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var gd=new Nt().fromArray([.8224621,.0331941,.0170827,.177538,.9668058,.0723974,-1e-7,1e-7,.9105199]),xd=new Nt().fromArray([1.2249401,-.0420569,-.0196376,-.2249404,1.0420571,-.0786361,1e-7,0,1.0982735]);function yd(i){return i.convertSRGBToLinear().applyMatrix3(xd)}function _d(i){return i.applyMatrix3(gd).convertLinearToSRGB()}var vd={[fn]:i=>i,[ie]:i=>i.convertSRGBToLinear(),[Lr]:yd},Md={[fn]:i=>i,[ie]:i=>i.convertLinearToSRGB(),[Lr]:_d},nn={enabled:!0,get legacyMode(){return console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."),!this.enabled},set legacyMode(i){console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."),this.enabled=!i},get workingColorSpace(){return fn},set workingColorSpace(i){console.warn("THREE.ColorManagement: .workingColorSpace is readonly.")},convert:function(i,t,e){if(this.enabled===!1||t===e||!t||!e)return i;let n=vd[t],s=Md[e];if(n===void 0||s===void 0)throw new Error(`Unsupported color space conversion, "${t}" to "${e}".`);return s(n(i))},fromWorkingColorSpace:function(i,t){return this.convert(i,this.workingColorSpace,t)},toWorkingColorSpace:function(i,t){return this.convert(i,t,this.workingColorSpace)}},Si,xr=class{static getDataURL(t){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let e;if(t instanceof HTMLCanvasElement)e=t;else{Si===void 0&&(Si=gr("canvas")),Si.width=t.width,Si.height=t.height;let n=Si.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),e=Si}return e.width>2048||e.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",t),e.toDataURL("image/jpeg",.6)):e.toDataURL("image/png")}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=gr("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Hi(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Hi(e[n]/255)*255):e[n]=Hi(e[n]);return{data:e,width:t.width,height:t.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},bd=0,yr=class{constructor(t=null){this.isSource=!0,Object.defineProperty(this,"id",{value:bd++}),this.uuid=Xn(),this.data=t,this.version=0}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(Ha(s[a].image)):r.push(Ha(s[a]))}else r=Ha(s);n.url=r}return e||(t.images[this.uuid]=n),n}};function Ha(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?xr.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var wd=0,Le=class i extends Yn{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=on,s=on,r=we,a=ci,o=je,l=Wn,c=i.DEFAULT_ANISOTROPY,h=en){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:wd++}),this.uuid=Xn(),this.name="",this.source=new yr(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Ht(0,0),this.repeat=new Ht(1,1),this.center=new Ht(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Nt,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,typeof h=="string"?this.colorSpace=h:(gs("THREE.Texture: Property .encoding has been replaced by .colorSpace."),this.colorSpace=h===li?ie:en),this.userData={},this.version=0,this.onUpdate=null,this.isRenderTargetTexture=!1,this.needsPMREMUpdate=!1}get image(){return this.source.data}set image(t=null){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==vh)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case qn:t.x=t.x-Math.floor(t.x);break;case on:t.x=t.x<0?0:1;break;case ys:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case qn:t.y=t.y-Math.floor(t.y);break;case on:t.y=t.y<0?0:1;break;case ys:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}get encoding(){return gs("THREE.Texture: Property .encoding has been replaced by .colorSpace."),this.colorSpace===ie?li:Th}set encoding(t){gs("THREE.Texture: Property .encoding has been replaced by .colorSpace."),this.colorSpace=t===li?ie:en}};Le.DEFAULT_IMAGE=null;Le.DEFAULT_MAPPING=vh;Le.DEFAULT_ANISOTROPY=1;var oe=class i{constructor(t=0,e=0,n=0,s=1){i.prototype.isVector4=!0,this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r,l=t.elements,c=l[0],h=l[4],u=l[8],f=l[1],d=l[5],g=l[9],x=l[2],m=l[6],p=l[10];if(Math.abs(h-f)<.01&&Math.abs(u-x)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+f)<.1&&Math.abs(u+x)<.1&&Math.abs(g+m)<.1&&Math.abs(c+d+p-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let y=(c+1)/2,b=(d+1)/2,w=(p+1)/2,R=(h+f)/4,A=(u+x)/4,P=(g+m)/4;return y>b&&y>w?y<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(y),s=R/n,r=A/n):b>w?b<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(b),n=R/s,r=P/s):w<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(w),n=A/r,s=P/r),this.set(n,s,r,e),this}let M=Math.sqrt((m-g)*(m-g)+(u-x)*(u-x)+(f-h)*(f-h));return Math.abs(M)<.001&&(M=1),this.x=(m-g)/M,this.y=(u-x)/M,this.z=(f-h)/M,this.w=Math.acos((c+d+p-1)/2),this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Math.max(t.x,Math.min(e.x,this.x)),this.y=Math.max(t.y,Math.min(e.y,this.y)),this.z=Math.max(t.z,Math.min(e.z,this.z)),this.w=Math.max(t.w,Math.min(e.w,this.w)),this}clampScalar(t,e){return this.x=Math.max(t,Math.min(e,this.x)),this.y=Math.max(t,Math.min(e,this.y)),this.z=Math.max(t,Math.min(e,this.z)),this.w=Math.max(t,Math.min(e,this.w)),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(t,Math.min(e,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},mo=class extends Yn{constructor(t=1,e=1,n={}){super(),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=1,this.scissor=new oe(0,0,t,e),this.scissorTest=!1,this.viewport=new oe(0,0,t,e);let s={width:t,height:e,depth:1};n.encoding!==void 0&&(gs("THREE.WebGLRenderTarget: option.encoding has been replaced by option.colorSpace."),n.colorSpace=n.encoding===li?ie:en),this.texture=new Le(s,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.flipY=!1,this.texture.generateMipmaps=n.generateMipmaps!==void 0?n.generateMipmaps:!1,this.texture.internalFormat=n.internalFormat!==void 0?n.internalFormat:null,this.texture.minFilter=n.minFilter!==void 0?n.minFilter:we,this.depthBuffer=n.depthBuffer!==void 0?n.depthBuffer:!0,this.stencilBuffer=n.stencilBuffer!==void 0?n.stencilBuffer:!1,this.depthTexture=n.depthTexture!==void 0?n.depthTexture:null,this.samples=n.samples!==void 0?n.samples:0}setSize(t,e,n=1){(this.width!==t||this.height!==e||this.depth!==n)&&(this.width=t,this.height=e,this.depth=n,this.texture.image.width=t,this.texture.image.height=e,this.texture.image.depth=n,this.dispose()),this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.texture=t.texture.clone(),this.texture.isRenderTargetTexture=!0;let e=Object.assign({},t.texture.image);return this.texture.source=new yr(e),this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,t.depthTexture!==null&&(this.depthTexture=t.depthTexture.clone()),this.samples=t.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},Cn=class extends mo{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},_r=class extends Le{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=te,this.minFilter=te,this.wrapR=on,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var go=class extends Le{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=te,this.minFilter=te,this.wrapR=on,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var dn=class{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],u=n[s+3],f=r[a+0],d=r[a+1],g=r[a+2],x=r[a+3];if(o===0){t[e+0]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u;return}if(o===1){t[e+0]=f,t[e+1]=d,t[e+2]=g,t[e+3]=x;return}if(u!==x||l!==f||c!==d||h!==g){let m=1-o,p=l*f+c*d+h*g+u*x,M=p>=0?1:-1,y=1-p*p;if(y>Number.EPSILON){let w=Math.sqrt(y),R=Math.atan2(w,p*M);m=Math.sin(m*R)/w,o=Math.sin(o*R)/w}let b=o*M;if(l=l*m+f*b,c=c*m+d*b,h=h*m+g*b,u=u*m+x*b,m===1-o){let w=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=w,c*=w,h*=w,u*=w}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],u=r[a],f=r[a+1],d=r[a+2],g=r[a+3];return t[e]=o*g+h*u+l*d-c*f,t[e+1]=l*g+h*f+c*u-o*d,t[e+2]=c*g+h*d+o*f-l*u,t[e+3]=h*g-o*u-l*f-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e){let n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),u=o(r/2),f=l(n/2),d=l(s/2),g=l(r/2);switch(a){case"XYZ":this._x=f*h*u+c*d*g,this._y=c*d*u-f*h*g,this._z=c*h*g+f*d*u,this._w=c*h*u-f*d*g;break;case"YXZ":this._x=f*h*u+c*d*g,this._y=c*d*u-f*h*g,this._z=c*h*g-f*d*u,this._w=c*h*u+f*d*g;break;case"ZXY":this._x=f*h*u-c*d*g,this._y=c*d*u+f*h*g,this._z=c*h*g+f*d*u,this._w=c*h*u-f*d*g;break;case"ZYX":this._x=f*h*u-c*d*g,this._y=c*d*u+f*h*g,this._z=c*h*g-f*d*u,this._w=c*h*u+f*d*g;break;case"YZX":this._x=f*h*u+c*d*g,this._y=c*d*u+f*h*g,this._z=c*h*g-f*d*u,this._w=c*h*u-f*d*g;break;case"XZY":this._x=f*h*u-c*d*g,this._y=c*d*u-f*h*g,this._z=c*h*g+f*d*u,this._w=c*h*u+f*d*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e!==!1&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],u=e[10],f=n+o+u;if(f>0){let d=.5/Math.sqrt(f+1);this._w=.25/d,this._x=(h-l)*d,this._y=(r-c)*d,this._z=(a-s)*d}else if(n>o&&n>u){let d=2*Math.sqrt(1+n-o-u);this._w=(h-l)/d,this._x=.25*d,this._y=(s+a)/d,this._z=(r+c)/d}else if(o>u){let d=2*Math.sqrt(1+o-n-u);this._w=(r-c)/d,this._x=(s+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+u-n-o);this._w=(a-s)/d,this._x=(r+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<Number.EPSILON?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Fe(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){if(e===0)return this;if(e===1)return this.copy(t);let n=this._x,s=this._y,r=this._z,a=this._w,o=a*t._w+n*t._x+s*t._y+r*t._z;if(o<0?(this._w=-t._w,this._x=-t._x,this._y=-t._y,this._z=-t._z,o=-o):this.copy(t),o>=1)return this._w=a,this._x=n,this._y=s,this._z=r,this;let l=1-o*o;if(l<=Number.EPSILON){let d=1-e;return this._w=d*a+e*this._w,this._x=d*n+e*this._x,this._y=d*s+e*this._y,this._z=d*r+e*this._z,this.normalize(),this._onChangeCallback(),this}let c=Math.sqrt(l),h=Math.atan2(c,o),u=Math.sin((1-e)*h)/c,f=Math.sin(e*h)/c;return this._w=a*u+this._w*f,this._x=n*u+this._x*f,this._y=s*u+this._y*f,this._z=r*u+this._z*f,this._onChangeCallback(),this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=Math.random(),e=Math.sqrt(1-t),n=Math.sqrt(t),s=2*Math.PI*Math.random(),r=2*Math.PI*Math.random();return this.set(e*Math.cos(s),n*Math.sin(r),n*Math.cos(r),e*Math.sin(s))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},L=class i{constructor(t=0,e=0,n=0){i.prototype.isVector3=!0,this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Nc.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Nc.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=l*e+a*s-o*n,h=l*n+o*e-r*s,u=l*s+r*n-a*e,f=-r*e-a*n-o*s;return this.x=c*l+f*-r+h*-o-u*-a,this.y=h*l+f*-a+u*-r-c*-o,this.z=u*l+f*-o+c*-a-h*-r,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Math.max(t.x,Math.min(e.x,this.x)),this.y=Math.max(t.y,Math.min(e.y,this.y)),this.z=Math.max(t.z,Math.min(e.z,this.z)),this}clampScalar(t,e){return this.x=Math.max(t,Math.min(e,this.x)),this.y=Math.max(t,Math.min(e,this.y)),this.z=Math.max(t,Math.min(e,this.z)),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(t,Math.min(e,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return Ga.copy(this).projectOnVector(t),this.sub(Ga)}reflect(t){return this.sub(Ga.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Fe(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=(Math.random()-.5)*2,e=Math.random()*Math.PI*2,n=Math.sqrt(1-t**2);return this.x=n*Math.cos(e),this.y=n*Math.sin(e),this.z=t,this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Ga=new L,Nc=new dn,hi=class{constructor(t=new L(1/0,1/0,1/0),e=new L(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(vn.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(vn.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=vn.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){if(t.updateWorldMatrix(!1,!1),t.boundingBox!==void 0)t.boundingBox===null&&t.computeBoundingBox(),Ei.copy(t.boundingBox),Ei.applyMatrix4(t.matrixWorld),this.union(Ei);else{let s=t.geometry;if(s!==void 0)if(e&&s.attributes!==void 0&&s.attributes.position!==void 0){let r=s.attributes.position;for(let a=0,o=r.count;a<o;a++)vn.fromBufferAttribute(r,a).applyMatrix4(t.matrixWorld),this.expandByPoint(vn)}else s.boundingBox===null&&s.computeBoundingBox(),Ei.copy(s.boundingBox),Ei.applyMatrix4(t.matrixWorld),this.union(Ei)}let n=t.children;for(let s=0,r=n.length;s<r;s++)this.expandByObject(n[s],e);return this}containsPoint(t){return!(t.x<this.min.x||t.x>this.max.x||t.y<this.min.y||t.y>this.max.y||t.z<this.min.z||t.z>this.max.z)}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return!(t.max.x<this.min.x||t.min.x>this.max.x||t.max.y<this.min.y||t.min.y>this.max.y||t.max.z<this.min.z||t.min.z>this.max.z)}intersectsSphere(t){return this.clampPoint(t.center,vn),vn.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(hs),qs.subVectors(this.max,hs),Ai.subVectors(t.a,hs),Ti.subVectors(t.b,hs),Ri.subVectors(t.c,hs),Un.subVectors(Ti,Ai),Dn.subVectors(Ri,Ti),ti.subVectors(Ai,Ri);let e=[0,-Un.z,Un.y,0,-Dn.z,Dn.y,0,-ti.z,ti.y,Un.z,0,-Un.x,Dn.z,0,-Dn.x,ti.z,0,-ti.x,-Un.y,Un.x,0,-Dn.y,Dn.x,0,-ti.y,ti.x,0];return!Wa(e,Ai,Ti,Ri,qs)||(e=[1,0,0,0,1,0,0,0,1],!Wa(e,Ai,Ti,Ri,qs))?!1:(Ys.crossVectors(Un,Dn),e=[Ys.x,Ys.y,Ys.z],Wa(e,Ai,Ti,Ri,qs))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,vn).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(vn).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(_n[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),_n[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),_n[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),_n[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),_n[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),_n[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),_n[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),_n[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(_n),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}},_n=[new L,new L,new L,new L,new L,new L,new L,new L],vn=new L,Ei=new hi,Ai=new L,Ti=new L,Ri=new L,Un=new L,Dn=new L,ti=new L,hs=new L,qs=new L,Ys=new L,ei=new L;function Wa(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){ei.fromArray(i,r);let o=s.x*Math.abs(ei.x)+s.y*Math.abs(ei.y)+s.z*Math.abs(ei.z),l=t.dot(ei),c=e.dot(ei),h=n.dot(ei);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var Sd=new hi,us=new L,Xa=new L,vs=class{constructor(t=new L,e=-1){this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):Sd.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;us.subVectors(t,this.center);let e=us.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(us,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Xa.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(us.copy(t.center).add(Xa)),this.expandByPoint(us.copy(t.center).sub(Xa))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}},Mn=new L,qa=new L,$s=new L,On=new L,Ya=new L,Zs=new L,$a=new L,xo=class{constructor(t=new L,e=new L(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Mn)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Mn.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Mn.copy(this.origin).addScaledVector(this.direction,e),Mn.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){qa.copy(t).add(e).multiplyScalar(.5),$s.copy(e).sub(t).normalize(),On.copy(this.origin).sub(qa);let r=t.distanceTo(e)*.5,a=-this.direction.dot($s),o=On.dot(this.direction),l=-On.dot($s),c=On.lengthSq(),h=Math.abs(1-a*a),u,f,d,g;if(h>0)if(u=a*l-o,f=a*o-l,g=r*h,u>=0)if(f>=-g)if(f<=g){let x=1/h;u*=x,f*=x,d=u*(u+a*f+2*o)+f*(a*u+f+2*l)+c}else f=r,u=Math.max(0,-(a*f+o)),d=-u*u+f*(f+2*l)+c;else f=-r,u=Math.max(0,-(a*f+o)),d=-u*u+f*(f+2*l)+c;else f<=-g?(u=Math.max(0,-(-a*r+o)),f=u>0?-r:Math.min(Math.max(-r,-l),r),d=-u*u+f*(f+2*l)+c):f<=g?(u=0,f=Math.min(Math.max(-r,-l),r),d=f*(f+2*l)+c):(u=Math.max(0,-(a*r+o)),f=u>0?r:Math.min(Math.max(-r,-l),r),d=-u*u+f*(f+2*l)+c);else f=a>0?-r:r,u=Math.max(0,-(a*f+o)),d=-u*u+f*(f+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(qa).addScaledVector($s,f),d}intersectSphere(t,e){Mn.subVectors(t.center,this.origin);let n=Mn.dot(this.direction),s=Mn.dot(Mn)-n*n,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,f=this.origin;return c>=0?(n=(t.min.x-f.x)*c,s=(t.max.x-f.x)*c):(n=(t.max.x-f.x)*c,s=(t.min.x-f.x)*c),h>=0?(r=(t.min.y-f.y)*h,a=(t.max.y-f.y)*h):(r=(t.max.y-f.y)*h,a=(t.min.y-f.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),u>=0?(o=(t.min.z-f.z)*u,l=(t.max.z-f.z)*u):(o=(t.max.z-f.z)*u,l=(t.min.z-f.z)*u),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,Mn)!==null}intersectTriangle(t,e,n,s,r){Ya.subVectors(e,t),Zs.subVectors(n,t),$a.crossVectors(Ya,Zs);let a=this.direction.dot($a),o;if(a>0){if(s)return null;o=1}else if(a<0)o=-1,a=-a;else return null;On.subVectors(this.origin,t);let l=o*this.direction.dot(Zs.crossVectors(On,Zs));if(l<0)return null;let c=o*this.direction.dot(Ya.cross(On));if(c<0||l+c>a)return null;let h=-o*On.dot($a);return h<0?null:this.at(h/a,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Jt=class i{constructor(t,e,n,s,r,a,o,l,c,h,u,f,d,g,x,m){i.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c,h,u,f,d,g,x,m)}set(t,e,n,s,r,a,o,l,c,h,u,f,d,g,x,m){let p=this.elements;return p[0]=t,p[4]=e,p[8]=n,p[12]=s,p[1]=r,p[5]=a,p[9]=o,p[13]=l,p[2]=c,p[6]=h,p[10]=u,p[14]=f,p[3]=d,p[7]=g,p[11]=x,p[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){let e=this.elements,n=t.elements,s=1/Ci.setFromMatrixColumn(t,0).length(),r=1/Ci.setFromMatrixColumn(t,1).length(),a=1/Ci.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){let f=a*h,d=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=d+g*c,e[5]=f-x*c,e[9]=-o*l,e[2]=x-f*c,e[6]=g+d*c,e[10]=a*l}else if(t.order==="YXZ"){let f=l*h,d=l*u,g=c*h,x=c*u;e[0]=f+x*o,e[4]=g*o-d,e[8]=a*c,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=d*o-g,e[6]=x+f*o,e[10]=a*l}else if(t.order==="ZXY"){let f=l*h,d=l*u,g=c*h,x=c*u;e[0]=f-x*o,e[4]=-a*u,e[8]=g+d*o,e[1]=d+g*o,e[5]=a*h,e[9]=x-f*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let f=a*h,d=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=g*c-d,e[8]=f*c+x,e[1]=l*u,e[5]=x*c+f,e[9]=d*c-g,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let f=a*l,d=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=x-f*u,e[8]=g*u+d,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=d*u+g,e[10]=f-x*u}else if(t.order==="XZY"){let f=a*l,d=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=f*u+x,e[5]=a*h,e[9]=d*u-g,e[2]=g*u-d,e[6]=o*h,e[10]=x*u+f}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Ed,t,Ad)}lookAt(t,e,n){let s=this.elements;return Ze.subVectors(t,e),Ze.lengthSq()===0&&(Ze.z=1),Ze.normalize(),Nn.crossVectors(n,Ze),Nn.lengthSq()===0&&(Math.abs(n.z)===1?Ze.x+=1e-4:Ze.z+=1e-4,Ze.normalize(),Nn.crossVectors(n,Ze)),Nn.normalize(),Js.crossVectors(Ze,Nn),s[0]=Nn.x,s[4]=Js.x,s[8]=Ze.x,s[1]=Nn.y,s[5]=Js.y,s[9]=Ze.y,s[2]=Nn.z,s[6]=Js.z,s[10]=Ze.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],u=n[5],f=n[9],d=n[13],g=n[2],x=n[6],m=n[10],p=n[14],M=n[3],y=n[7],b=n[11],w=n[15],R=s[0],A=s[4],P=s[8],_=s[12],S=s[1],Y=s[5],J=s[9],D=s[13],z=s[2],k=s[6],j=s[10],B=s[14],G=s[3],$=s[7],Z=s[11],I=s[15];return r[0]=a*R+o*S+l*z+c*G,r[4]=a*A+o*Y+l*k+c*$,r[8]=a*P+o*J+l*j+c*Z,r[12]=a*_+o*D+l*B+c*I,r[1]=h*R+u*S+f*z+d*G,r[5]=h*A+u*Y+f*k+d*$,r[9]=h*P+u*J+f*j+d*Z,r[13]=h*_+u*D+f*B+d*I,r[2]=g*R+x*S+m*z+p*G,r[6]=g*A+x*Y+m*k+p*$,r[10]=g*P+x*J+m*j+p*Z,r[14]=g*_+x*D+m*B+p*I,r[3]=M*R+y*S+b*z+w*G,r[7]=M*A+y*Y+b*k+w*$,r[11]=M*P+y*J+b*j+w*Z,r[15]=M*_+y*D+b*B+w*I,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],u=t[6],f=t[10],d=t[14],g=t[3],x=t[7],m=t[11],p=t[15];return g*(+r*l*u-s*c*u-r*o*f+n*c*f+s*o*d-n*l*d)+x*(+e*l*d-e*c*f+r*a*f-s*a*d+s*c*h-r*l*h)+m*(+e*c*u-e*o*d-r*a*u+n*a*d+r*o*h-n*c*h)+p*(-s*o*h-e*l*u+e*o*f+s*a*u-n*a*f+n*l*h)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=t[9],f=t[10],d=t[11],g=t[12],x=t[13],m=t[14],p=t[15],M=u*m*c-x*f*c+x*l*d-o*m*d-u*l*p+o*f*p,y=g*f*c-h*m*c-g*l*d+a*m*d+h*l*p-a*f*p,b=h*x*c-g*u*c+g*o*d-a*x*d-h*o*p+a*u*p,w=g*u*l-h*x*l-g*o*f+a*x*f+h*o*m-a*u*m,R=e*M+n*y+s*b+r*w;if(R===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/R;return t[0]=M*A,t[1]=(x*f*r-u*m*r-x*s*d+n*m*d+u*s*p-n*f*p)*A,t[2]=(o*m*r-x*l*r+x*s*c-n*m*c-o*s*p+n*l*p)*A,t[3]=(u*l*r-o*f*r-u*s*c+n*f*c+o*s*d-n*l*d)*A,t[4]=y*A,t[5]=(h*m*r-g*f*r+g*s*d-e*m*d-h*s*p+e*f*p)*A,t[6]=(g*l*r-a*m*r-g*s*c+e*m*c+a*s*p-e*l*p)*A,t[7]=(a*f*r-h*l*r+h*s*c-e*f*c-a*s*d+e*l*d)*A,t[8]=b*A,t[9]=(g*u*r-h*x*r-g*n*d+e*x*d+h*n*p-e*u*p)*A,t[10]=(a*x*r-g*o*r+g*n*c-e*x*c-a*n*p+e*o*p)*A,t[11]=(h*o*r-a*u*r-h*n*c+e*u*c+a*n*d-e*o*d)*A,t[12]=w*A,t[13]=(h*x*s-g*u*s+g*n*f-e*x*f-h*n*m+e*u*m)*A,t[14]=(g*o*s-a*x*s-g*n*l+e*x*l+a*n*m-e*o*m)*A,t[15]=(a*u*s-h*o*s+h*n*l-e*u*l-a*n*f+e*o*f)*A,this}scale(t){let e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,u=o+o,f=r*c,d=r*h,g=r*u,x=a*h,m=a*u,p=o*u,M=l*c,y=l*h,b=l*u,w=n.x,R=n.y,A=n.z;return s[0]=(1-(x+p))*w,s[1]=(d+b)*w,s[2]=(g-y)*w,s[3]=0,s[4]=(d-b)*R,s[5]=(1-(f+p))*R,s[6]=(m+M)*R,s[7]=0,s[8]=(g+y)*A,s[9]=(m-M)*A,s[10]=(1-(f+x))*A,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){let s=this.elements,r=Ci.set(s[0],s[1],s[2]).length(),a=Ci.set(s[4],s[5],s[6]).length(),o=Ci.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),t.x=s[12],t.y=s[13],t.z=s[14],sn.copy(this);let c=1/r,h=1/a,u=1/o;return sn.elements[0]*=c,sn.elements[1]*=c,sn.elements[2]*=c,sn.elements[4]*=h,sn.elements[5]*=h,sn.elements[6]*=h,sn.elements[8]*=u,sn.elements[9]*=u,sn.elements[10]*=u,e.setFromRotationMatrix(sn),n.x=r,n.y=a,n.z=o,this}makePerspective(t,e,n,s,r,a,o=Rn){let l=this.elements,c=2*r/(e-t),h=2*r/(n-s),u=(e+t)/(e-t),f=(n+s)/(n-s),d,g;if(o===Rn)d=-(a+r)/(a-r),g=-2*a*r/(a-r);else if(o===mr)d=-a/(a-r),g=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return l[0]=c,l[4]=0,l[8]=u,l[12]=0,l[1]=0,l[5]=h,l[9]=f,l[13]=0,l[2]=0,l[6]=0,l[10]=d,l[14]=g,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=Rn){let l=this.elements,c=1/(e-t),h=1/(n-s),u=1/(a-r),f=(e+t)*c,d=(n+s)*h,g,x;if(o===Rn)g=(a+r)*u,x=-2*u;else if(o===mr)g=r*u,x=-1*u;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return l[0]=2*c,l[4]=0,l[8]=0,l[12]=-f,l[1]=0,l[5]=2*h,l[9]=0,l[13]=-d,l[2]=0,l[6]=0,l[10]=x,l[14]=-g,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}},Ci=new L,sn=new Jt,Ed=new L(0,0,0),Ad=new L(1,1,1),Nn=new L,Js=new L,Ze=new L,Fc=new Jt,zc=new dn,Yi=class i{constructor(t=0,e=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],u=s[2],f=s[6],d=s[10];switch(e){case"XYZ":this._y=Math.asin(Fe(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(f,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Fe(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(Fe(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-u,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Fe(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(f,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Fe(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-Fe(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(f,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,d),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return Fc.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Fc,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return zc.setFromEuler(this),this.setFromQuaternion(zc,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Yi.DEFAULT_ORDER="XYZ";var vr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},Td=0,kc=new L,Pi=new dn,bn=new Jt,js=new L,fs=new L,Rd=new L,Cd=new dn,Bc=new L(1,0,0),Vc=new L(0,1,0),Hc=new L(0,0,1),Pd={type:"added"},Id={type:"removed"},Ve=class i extends Yn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Td++}),this.uuid=Xn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new L,e=new Yi,n=new dn,s=new L(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Jt},normalMatrix:{value:new Nt}}),this.matrix=new Jt,this.matrixWorld=new Jt,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.layers=new vr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Pi.setFromAxisAngle(t,e),this.quaternion.multiply(Pi),this}rotateOnWorldAxis(t,e){return Pi.setFromAxisAngle(t,e),this.quaternion.premultiply(Pi),this}rotateX(t){return this.rotateOnAxis(Bc,t)}rotateY(t){return this.rotateOnAxis(Vc,t)}rotateZ(t){return this.rotateOnAxis(Hc,t)}translateOnAxis(t,e){return kc.copy(t).applyQuaternion(this.quaternion),this.position.add(kc.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Bc,t)}translateY(t){return this.translateOnAxis(Vc,t)}translateZ(t){return this.translateOnAxis(Hc,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(bn.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?js.copy(t):js.set(t,e,n);let s=this.parent;this.updateWorldMatrix(!0,!1),fs.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?bn.lookAt(fs,js,this.up):bn.lookAt(js,fs,this.up),this.quaternion.setFromRotationMatrix(bn),s&&(bn.extractRotation(s.matrixWorld),Pi.setFromRotationMatrix(bn),this.quaternion.premultiply(Pi.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.parent!==null&&t.parent.remove(t),t.parent=this,this.children.push(t),t.dispatchEvent(Pd)):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Id)),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),bn.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),bn.multiply(t.parent.matrixWorld)),t.applyMatrix4(bn),this.add(t),t.updateWorldMatrix(!1,!0),this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e){let n=[];this[t]===e&&n.push(this);for(let s=0,r=this.children.length;s<r;s++){let a=this.children[s].getObjectsByProperty(t,e);a.length>0&&(n=n.concat(a))}return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(fs,t,Rd),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(fs,Cd,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}traverse(t){t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,s=e.length;n<s;n++){let r=e[n];(r.matrixWorldAutoUpdate===!0||t===!0)&&r.updateMatrixWorld(t)}}updateWorldMatrix(t,e){let n=this.parent;if(t===!0&&n!==null&&n.matrixWorldAutoUpdate===!0&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix),e===!0){let s=this.children;for(let r=0,a=s.length;r<a;r++){let o=s[r];o.matrixWorldAutoUpdate===!0&&o.updateWorldMatrix(!1,!0)}}}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(t.shapes,u)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),u=a(t.shapes),f=a(t.skeletons),d=a(t.animations),g=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),f.length>0&&(n.skeletons=f),d.length>0&&(n.animations=d),g.length>0&&(n.nodes=g)}return n.object=s,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let s=t.children[n];this.add(s.clone())}return this}};Ve.DEFAULT_UP=new L(0,1,0);Ve.DEFAULT_MATRIX_AUTO_UPDATE=!0;Ve.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var rn=new L,wn=new L,Za=new L,Sn=new L,Ii=new L,Li=new L,Gc=new L,Ja=new L,ja=new L,Ka=new L,Ks=!1,Bi=class i{constructor(t=new L,e=new L,n=new L){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),rn.subVectors(t,e),s.cross(rn);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){rn.subVectors(s,e),wn.subVectors(n,e),Za.subVectors(t,e);let a=rn.dot(rn),o=rn.dot(wn),l=rn.dot(Za),c=wn.dot(wn),h=wn.dot(Za),u=a*c-o*o;if(u===0)return r.set(-2,-1,-1);let f=1/u,d=(c*l-o*h)*f,g=(a*h-o*l)*f;return r.set(1-d-g,g,d)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,Sn),Sn.x>=0&&Sn.y>=0&&Sn.x+Sn.y<=1}static getUV(t,e,n,s,r,a,o,l){return Ks===!1&&(console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."),Ks=!0),this.getInterpolation(t,e,n,s,r,a,o,l)}static getInterpolation(t,e,n,s,r,a,o,l){return this.getBarycoord(t,e,n,s,Sn),l.setScalar(0),l.addScaledVector(r,Sn.x),l.addScaledVector(a,Sn.y),l.addScaledVector(o,Sn.z),l}static isFrontFacing(t,e,n,s){return rn.subVectors(n,e),wn.subVectors(t,e),rn.cross(wn).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return rn.subVectors(this.c,this.b),wn.subVectors(this.a,this.b),rn.cross(wn).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getUV(t,e,n,s,r){return Ks===!1&&(console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."),Ks=!0),i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}getInterpolation(t,e,n,s,r){return i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,s=this.b,r=this.c,a,o;Ii.subVectors(s,n),Li.subVectors(r,n),Ja.subVectors(t,n);let l=Ii.dot(Ja),c=Li.dot(Ja);if(l<=0&&c<=0)return e.copy(n);ja.subVectors(t,s);let h=Ii.dot(ja),u=Li.dot(ja);if(h>=0&&u<=h)return e.copy(s);let f=l*u-h*c;if(f<=0&&l>=0&&h<=0)return a=l/(l-h),e.copy(n).addScaledVector(Ii,a);Ka.subVectors(t,r);let d=Ii.dot(Ka),g=Li.dot(Ka);if(g>=0&&d<=g)return e.copy(r);let x=d*c-l*g;if(x<=0&&c>=0&&g<=0)return o=c/(c-g),e.copy(n).addScaledVector(Li,o);let m=h*g-d*u;if(m<=0&&u-h>=0&&d-g>=0)return Gc.subVectors(r,s),o=(u-h)/(u-h+(d-g)),e.copy(s).addScaledVector(Gc,o);let p=1/(m+x+f);return a=x*p,o=f*p,e.copy(n).addScaledVector(Ii,a).addScaledVector(Li,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Ld=0,ui=class extends Yn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Ld++}),this.uuid=Xn(),this.name="",this.type="Material",this.blending=Hn,this.side=un,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Pr,this.blendDst=ts,this.blendEquation=zn,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.depthFunc=oo,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=rd,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Fa,this.stencilZFail=Fa,this.stencilZPass=Fa,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBuild(){}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){console.warn(`THREE.Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){console.warn(`THREE.Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==Hn&&(n.blending=this.blending),this.side!==un&&(n.side=this.side),this.vertexColors&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=this.transparent),n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.stencilWrite=this.stencilWrite,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=this.alphaHash),this.alphaToCoverage===!0&&(n.alphaToCoverage=this.alphaToCoverage),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=this.premultipliedAlpha),this.forceSinglePass===!0&&(n.forceSinglePass=this.forceSinglePass),this.wireframe===!0&&(n.wireframe=this.wireframe),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=this.flatShading),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Ih={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},an={h:0,s:0,l:0},Qs={h:0,s:0,l:0};function Qa(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var Ct=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=ie){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,nn.toWorkingColorSpace(this,e),this}setRGB(t,e,n,s=nn.workingColorSpace){return this.r=t,this.g=e,this.b=n,nn.toWorkingColorSpace(this,s),this}setHSL(t,e,n,s=nn.workingColorSpace){if(t=pd(t,1),e=Fe(e,0,1),n=Fe(n,0,1),e===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=Qa(a,r,t+1/3),this.g=Qa(a,r,t),this.b=Qa(a,r,t-1/3)}return nn.toWorkingColorSpace(this,s),this}setStyle(t,e=ie){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,e);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:console.warn("THREE.Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);console.warn("THREE.Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=ie){let n=Ih[t.toLowerCase()];return n!==void 0?this.setHex(n,e):console.warn("THREE.Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Hi(t.r),this.g=Hi(t.g),this.b=Hi(t.b),this}copyLinearToSRGB(t){return this.r=Va(t.r),this.g=Va(t.g),this.b=Va(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=ie){return nn.fromWorkingColorSpace(Pe.copy(this),t),Math.round(Fe(Pe.r*255,0,255))*65536+Math.round(Fe(Pe.g*255,0,255))*256+Math.round(Fe(Pe.b*255,0,255))}getHexString(t=ie){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=nn.workingColorSpace){nn.fromWorkingColorSpace(Pe.copy(this),e);let n=Pe.r,s=Pe.g,r=Pe.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case n:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-n)/u+2;break;case r:l=(n-s)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=nn.workingColorSpace){return nn.fromWorkingColorSpace(Pe.copy(this),e),t.r=Pe.r,t.g=Pe.g,t.b=Pe.b,t}getStyle(t=ie){nn.fromWorkingColorSpace(Pe.copy(this),t);let e=Pe.r,n=Pe.g,s=Pe.b;return t!==ie?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(an),an.h+=t,an.s+=e,an.l+=n,this.setHSL(an.h,an.s,an.l),this}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(an),t.getHSL(Qs);let n=ka(an.h,Qs.h,e),s=ka(an.s,Qs.s,e),r=ka(an.l,Qs.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Pe=new Ct;Ct.NAMES=Ih;var fi=class extends ui{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ct(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.combine=_h,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}};var pe=new L,tr=new Ht,Se=class{constructor(t,e,n=!1){if(Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=ho,this.updateRange={offset:0,count:-1},this.gpuType=Bn,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)tr.fromBufferAttribute(this,e),tr.applyMatrix3(t),this.setXY(e,tr.x,tr.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)pe.fromBufferAttribute(this,e),pe.applyMatrix3(t),this.setXYZ(e,pe.x,pe.y,pe.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)pe.fromBufferAttribute(this,e),pe.applyMatrix4(t),this.setXYZ(e,pe.x,pe.y,pe.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)pe.fromBufferAttribute(this,e),pe.applyNormalMatrix(t),this.setXYZ(e,pe.x,pe.y,pe.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)pe.fromBufferAttribute(this,e),pe.transformDirection(t),this.setXYZ(e,pe.x,pe.y,pe.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=Tn(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=Kt(n,this.array)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=Tn(e,this.array)),e}setX(t,e){return this.normalized&&(e=Kt(e,this.array)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=Tn(e,this.array)),e}setY(t,e){return this.normalized&&(e=Kt(e,this.array)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=Tn(e,this.array)),e}setZ(t,e){return this.normalized&&(e=Kt(e,this.array)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=Tn(e,this.array)),e}setW(t,e){return this.normalized&&(e=Kt(e,this.array)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array),s=Kt(s,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array),s=Kt(s,this.array),r=Kt(r,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(t.name=this.name),this.usage!==ho&&(t.usage=this.usage),(this.updateRange.offset!==0||this.updateRange.count!==-1)&&(t.updateRange=this.updateRange),t}};var Mr=class extends Se{constructor(t,e,n){super(new Uint16Array(t),e,n)}};var br=class extends Se{constructor(t,e,n){super(new Uint32Array(t),e,n)}};var qt=class extends Se{constructor(t,e,n){super(new Float32Array(t),e,n)}};var Ud=0,tn=new Jt,to=new Ve,Ui=new L,Je=new hi,ds=new hi,be=new L,me=class i extends Yn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Ud++}),this.uuid=Xn(),this.name="",this.type="BufferGeometry",this.index=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Ph(t)?br:Mr)(t,1):this.index=t,this}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Nt().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(t){return tn.makeRotationFromQuaternion(t),this.applyMatrix4(tn),this}rotateX(t){return tn.makeRotationX(t),this.applyMatrix4(tn),this}rotateY(t){return tn.makeRotationY(t),this.applyMatrix4(tn),this}rotateZ(t){return tn.makeRotationZ(t),this.applyMatrix4(tn),this}translate(t,e,n){return tn.makeTranslation(t,e,n),this.applyMatrix4(tn),this}scale(t,e,n){return tn.makeScale(t,e,n),this.applyMatrix4(tn),this}lookAt(t){return to.lookAt(t),to.updateMatrix(),this.applyMatrix4(to.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ui).negate(),this.translate(Ui.x,Ui.y,Ui.z),this}setFromPoints(t){let e=[];for(let n=0,s=t.length;n<s;n++){let r=t[n];e.push(r.x,r.y,r.z||0)}return this.setAttribute("position",new qt(e,3)),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new hi);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error('THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box. Alternatively set "mesh.frustumCulled" to "false".',this),this.boundingBox.set(new L(-1/0,-1/0,-1/0),new L(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){let r=e[n];Je.setFromBufferAttribute(r),this.morphTargetsRelative?(be.addVectors(this.boundingBox.min,Je.min),this.boundingBox.expandByPoint(be),be.addVectors(this.boundingBox.max,Je.max),this.boundingBox.expandByPoint(be)):(this.boundingBox.expandByPoint(Je.min),this.boundingBox.expandByPoint(Je.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new vs);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error('THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere. Alternatively set "mesh.frustumCulled" to "false".',this),this.boundingSphere.set(new L,1/0);return}if(t){let n=this.boundingSphere.center;if(Je.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];ds.setFromBufferAttribute(o),this.morphTargetsRelative?(be.addVectors(Je.min,ds.min),Je.expandByPoint(be),be.addVectors(Je.max,ds.max),Je.expandByPoint(be)):(Je.expandByPoint(ds.min),Je.expandByPoint(ds.max))}Je.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)be.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(be));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)be.fromBufferAttribute(o,c),l&&(Ui.fromBufferAttribute(t,c),be.add(Ui)),s=Math.max(s,n.distanceToSquared(be))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.array,s=e.position.array,r=e.normal.array,a=e.uv.array,o=s.length/3;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Se(new Float32Array(4*o),4));let l=this.getAttribute("tangent").array,c=[],h=[];for(let S=0;S<o;S++)c[S]=new L,h[S]=new L;let u=new L,f=new L,d=new L,g=new Ht,x=new Ht,m=new Ht,p=new L,M=new L;function y(S,Y,J){u.fromArray(s,S*3),f.fromArray(s,Y*3),d.fromArray(s,J*3),g.fromArray(a,S*2),x.fromArray(a,Y*2),m.fromArray(a,J*2),f.sub(u),d.sub(u),x.sub(g),m.sub(g);let D=1/(x.x*m.y-m.x*x.y);isFinite(D)&&(p.copy(f).multiplyScalar(m.y).addScaledVector(d,-x.y).multiplyScalar(D),M.copy(d).multiplyScalar(x.x).addScaledVector(f,-m.x).multiplyScalar(D),c[S].add(p),c[Y].add(p),c[J].add(p),h[S].add(M),h[Y].add(M),h[J].add(M))}let b=this.groups;b.length===0&&(b=[{start:0,count:n.length}]);for(let S=0,Y=b.length;S<Y;++S){let J=b[S],D=J.start,z=J.count;for(let k=D,j=D+z;k<j;k+=3)y(n[k+0],n[k+1],n[k+2])}let w=new L,R=new L,A=new L,P=new L;function _(S){A.fromArray(r,S*3),P.copy(A);let Y=c[S];w.copy(Y),w.sub(A.multiplyScalar(A.dot(Y))).normalize(),R.crossVectors(P,Y);let D=R.dot(h[S])<0?-1:1;l[S*4]=w.x,l[S*4+1]=w.y,l[S*4+2]=w.z,l[S*4+3]=D}for(let S=0,Y=b.length;S<Y;++S){let J=b[S],D=J.start,z=J.count;for(let k=D,j=D+z;k<j;k+=3)_(n[k+0]),_(n[k+1]),_(n[k+2])}}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new Se(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let f=0,d=n.count;f<d;f++)n.setXYZ(f,0,0,0);let s=new L,r=new L,a=new L,o=new L,l=new L,c=new L,h=new L,u=new L;if(t)for(let f=0,d=t.count;f<d;f+=3){let g=t.getX(f+0),x=t.getX(f+1),m=t.getX(f+2);s.fromBufferAttribute(e,g),r.fromBufferAttribute(e,x),a.fromBufferAttribute(e,m),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),o.fromBufferAttribute(n,g),l.fromBufferAttribute(n,x),c.fromBufferAttribute(n,m),o.add(h),l.add(h),c.add(h),n.setXYZ(g,o.x,o.y,o.z),n.setXYZ(x,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let f=0,d=e.count;f<d;f+=3)s.fromBufferAttribute(e,f+0),r.fromBufferAttribute(e,f+1),a.fromBufferAttribute(e,f+2),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),n.setXYZ(f+0,h.x,h.y,h.z),n.setXYZ(f+1,h.x,h.y,h.z),n.setXYZ(f+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)be.fromBufferAttribute(t,e),be.normalize(),t.setXYZ(e,be.x,be.y,be.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,u=o.normalized,f=new c.constructor(l.length*h),d=0,g=0;for(let x=0,m=l.length;x<m;x++){o.isInterleavedBufferAttribute?d=l[x]*o.data.stride+o.offset:d=l[x]*h;for(let p=0;p<h;p++)f[g++]=c[d++]}return new Se(f,h,u)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,n);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let f=c[h],d=t(f,n);l.push(d)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.type,this.name!==""&&(t.name=this.name),Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,f=c.length;u<f;u++){let d=c[u];h.push(d.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere={center:o.center.toArray(),radius:o.radius}),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone(e));let s=t.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],u=r[c];for(let f=0,d=u.length;f<d;f++)h.push(u[f].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},Wc=new Jt,ni=new xo,er=new vs,Xc=new L,Di=new L,Oi=new L,Ni=new L,eo=new L,nr=new L,ir=new Ht,sr=new Ht,rr=new Ht,qc=new L,Yc=new L,$c=new L,ar=new L,or=new L,Vt=class extends Ve{constructor(t=new me,e=new fi){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){let n=this.geometry,s=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;e.fromBufferAttribute(s,t);let o=this.morphTargetInfluences;if(r&&o){nr.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=o[l],u=r[l];h!==0&&(eo.fromBufferAttribute(u,t),a?nr.addScaledVector(eo,h):nr.addScaledVector(eo.sub(e),h))}e.add(nr)}return e}raycast(t,e){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),er.copy(n.boundingSphere),er.applyMatrix4(r),ni.copy(t.ray).recast(t.near),!(er.containsPoint(ni.origin)===!1&&(ni.intersectSphere(er,Xc)===null||ni.origin.distanceToSquared(Xc)>(t.far-t.near)**2))&&(Wc.copy(r).invert(),ni.copy(t.ray).applyMatrix4(Wc),!(n.boundingBox!==null&&ni.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,ni)))}_computeIntersections(t,e,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,f=r.groups,d=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,x=f.length;g<x;g++){let m=f[g],p=a[m.materialIndex],M=Math.max(m.start,d.start),y=Math.min(o.count,Math.min(m.start+m.count,d.start+d.count));for(let b=M,w=y;b<w;b+=3){let R=o.getX(b),A=o.getX(b+1),P=o.getX(b+2);s=lr(this,p,t,n,c,h,u,R,A,P),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,d.start),x=Math.min(o.count,d.start+d.count);for(let m=g,p=x;m<p;m+=3){let M=o.getX(m),y=o.getX(m+1),b=o.getX(m+2);s=lr(this,a,t,n,c,h,u,M,y,b),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,x=f.length;g<x;g++){let m=f[g],p=a[m.materialIndex],M=Math.max(m.start,d.start),y=Math.min(l.count,Math.min(m.start+m.count,d.start+d.count));for(let b=M,w=y;b<w;b+=3){let R=b,A=b+1,P=b+2;s=lr(this,p,t,n,c,h,u,R,A,P),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,d.start),x=Math.min(l.count,d.start+d.count);for(let m=g,p=x;m<p;m+=3){let M=m,y=m+1,b=m+2;s=lr(this,a,t,n,c,h,u,M,y,b),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}};function Dd(i,t,e,n,s,r,a,o){let l;if(t.side===Ie?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,t.side===un,o),l===null)return null;or.copy(o),or.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(or);return c<e.near||c>e.far?null:{distance:c,point:or.clone(),object:i}}function lr(i,t,e,n,s,r,a,o,l,c){i.getVertexPosition(o,Di),i.getVertexPosition(l,Oi),i.getVertexPosition(c,Ni);let h=Dd(i,t,e,n,Di,Oi,Ni,ar);if(h){s&&(ir.fromBufferAttribute(s,o),sr.fromBufferAttribute(s,l),rr.fromBufferAttribute(s,c),h.uv=Bi.getInterpolation(ar,Di,Oi,Ni,ir,sr,rr,new Ht)),r&&(ir.fromBufferAttribute(r,o),sr.fromBufferAttribute(r,l),rr.fromBufferAttribute(r,c),h.uv1=Bi.getInterpolation(ar,Di,Oi,Ni,ir,sr,rr,new Ht),h.uv2=h.uv1),a&&(qc.fromBufferAttribute(a,o),Yc.fromBufferAttribute(a,l),$c.fromBufferAttribute(a,c),h.normal=Bi.getInterpolation(ar,Di,Oi,Ni,qc,Yc,$c,new L),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new L,materialIndex:0};Bi.getNormal(Di,Oi,Ni,u.normal),h.face=u}return h}var di=class i extends me{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],f=0,d=0;g("z","y","x",-1,-1,n,e,t,a,r,0),g("z","y","x",1,-1,n,e,-t,a,r,1),g("x","z","y",1,1,t,n,e,s,a,2),g("x","z","y",1,-1,t,n,-e,s,a,3),g("x","y","z",1,-1,t,e,n,s,r,4),g("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new qt(c,3)),this.setAttribute("normal",new qt(h,3)),this.setAttribute("uv",new qt(u,2));function g(x,m,p,M,y,b,w,R,A,P,_){let S=b/A,Y=w/P,J=b/2,D=w/2,z=R/2,k=A+1,j=P+1,B=0,G=0,$=new L;for(let Z=0;Z<j;Z++){let I=Z*Y-D;for(let W=0;W<k;W++){let ot=W*S-J;$[x]=ot*M,$[m]=I*y,$[p]=z,c.push($.x,$.y,$.z),$[x]=0,$[m]=0,$[p]=R>0?1:-1,h.push($.x,$.y,$.z),u.push(W/A),u.push(1-Z/P),B+=1}}for(let Z=0;Z<P;Z++)for(let I=0;I<A;I++){let W=f+I+k*Z,ot=f+I+k*(Z+1),ht=f+(I+1)+k*(Z+1),ft=f+(I+1)+k*Z;l.push(W,ot,ft),l.push(ot,ht,ft),G+=6}o.addGroup(d,G,_),d+=G,f+=B}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};function $i(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let s=i[e][n];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone():Array.isArray(s)?t[e][n]=s.slice():t[e][n]=s}}return t}function Ne(i){let t={};for(let e=0;e<i.length;e++){let n=$i(i[e]);for(let s in n)t[s]=n[s]}return t}function Od(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function Lh(i){return i.getRenderTarget()===null?i.outputColorSpace:fn}var Nd={clone:$i,merge:Ne},Fd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,zd=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,le=class extends ui{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Fd,this.fragmentShader=zd,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={derivatives:!1,fragDepth:!1,drawBuffers:!1,shaderTextureLOD:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=$i(t.uniforms),this.uniformsGroups=Od(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}},wr=class extends Ve{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Jt,this.projectionMatrix=new Jt,this.projectionMatrixInverse=new Jt,this.coordinateSystem=Rn}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(-e[8],-e[9],-e[10]).normalize()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(t,e){super.updateWorldMatrix(t,e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},ze=class extends wr{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=fo*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(za*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return fo*2*Math.atan(Math.tan(za*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(za*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}},Fi=-90,zi=1,yo=class extends Ve{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null;let s=new ze(Fi,zi,t,e);s.layers=this.layers,this.add(s);let r=new ze(Fi,zi,t,e);r.layers=this.layers,this.add(r);let a=new ze(Fi,zi,t,e);a.layers=this.layers,this.add(a);let o=new ze(Fi,zi,t,e);o.layers=this.layers,this.add(o);let l=new ze(Fi,zi,t,e);l.layers=this.layers,this.add(l);let c=new ze(Fi,zi,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===Rn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===mr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let n=this.renderTarget;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[s,r,a,o,l,c]=this.children,h=t.getRenderTarget(),u=t.xr.enabled;t.xr.enabled=!1;let f=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,t.setRenderTarget(n,0),t.render(e,s),t.setRenderTarget(n,1),t.render(e,r),t.setRenderTarget(n,2),t.render(e,a),t.setRenderTarget(n,3),t.render(e,o),t.setRenderTarget(n,4),t.render(e,l),n.texture.generateMipmaps=f,t.setRenderTarget(n,5),t.render(e,c),t.setRenderTarget(h),t.xr.enabled=u,n.texture.needsPMREMUpdate=!0}},Sr=class extends Le{constructor(t,e,n,s,r,a,o,l,c,h){t=t!==void 0?t:[],e=e!==void 0?e:Wi,super(t,e,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},_o=class extends Cn{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];e.encoding!==void 0&&(gs("THREE.WebGLCubeRenderTarget: option.encoding has been replaced by option.colorSpace."),e.colorSpace=e.encoding===li?ie:en),this.texture=new Sr(s,e.mapping,e.wrapS,e.wrapT,e.magFilter,e.minFilter,e.format,e.type,e.anisotropy,e.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=e.generateMipmaps!==void 0?e.generateMipmaps:!1,this.texture.minFilter=e.minFilter!==void 0?e.minFilter:we}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new di(5,5,5),r=new le({name:"CubemapFromEquirect",uniforms:$i(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Ie,blending:Vn});r.uniforms.tEquirect.value=e;let a=new Vt(s,r),o=e.minFilter;return e.minFilter===ci&&(e.minFilter=we),new yo(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e,n,s){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}},no=new L,kd=new L,Bd=new Nt,An=class{constructor(t=new L(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let s=no.subVectors(n,e).cross(kd.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e){let n=t.delta(no),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let r=-(t.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:e.copy(t.start).addScaledVector(n,r)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||Bd.getNormalMatrix(t),s=this.coplanarPoint(no).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}},ii=new vs,cr=new L,Ms=class{constructor(t=new An,e=new An,n=new An,s=new An,r=new An,a=new An){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=Rn){let n=this.planes,s=t.elements,r=s[0],a=s[1],o=s[2],l=s[3],c=s[4],h=s[5],u=s[6],f=s[7],d=s[8],g=s[9],x=s[10],m=s[11],p=s[12],M=s[13],y=s[14],b=s[15];if(n[0].setComponents(l-r,f-c,m-d,b-p).normalize(),n[1].setComponents(l+r,f+c,m+d,b+p).normalize(),n[2].setComponents(l+a,f+h,m+g,b+M).normalize(),n[3].setComponents(l-a,f-h,m-g,b-M).normalize(),n[4].setComponents(l-o,f-u,m-x,b-y).normalize(),e===Rn)n[5].setComponents(l+o,f+u,m+x,b+y).normalize();else if(e===mr)n[5].setComponents(o,u,x,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ii.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ii.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ii)}intersectsSprite(t){return ii.center.set(0,0,0),ii.radius=.7071067811865476,ii.applyMatrix4(t.matrixWorld),this.intersectsSphere(ii)}intersectsSphere(t){let e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let s=e[n];if(cr.x=s.normal.x>0?t.max.x:t.min.x,cr.y=s.normal.y>0?t.max.y:t.min.y,cr.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(cr)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};function Uh(){let i=null,t=!1,e=null,n=null;function s(r,a){e(r,a),n=i.requestAnimationFrame(s)}return{start:function(){t!==!0&&e!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function Vd(i,t){let e=t.isWebGL2,n=new WeakMap;function s(c,h){let u=c.array,f=c.usage,d=i.createBuffer();i.bindBuffer(h,d),i.bufferData(h,u,f),c.onUploadCallback();let g;if(u instanceof Float32Array)g=i.FLOAT;else if(u instanceof Uint16Array)if(c.isFloat16BufferAttribute)if(e)g=i.HALF_FLOAT;else throw new Error("THREE.WebGLAttributes: Usage of Float16BufferAttribute requires WebGL2.");else g=i.UNSIGNED_SHORT;else if(u instanceof Int16Array)g=i.SHORT;else if(u instanceof Uint32Array)g=i.UNSIGNED_INT;else if(u instanceof Int32Array)g=i.INT;else if(u instanceof Int8Array)g=i.BYTE;else if(u instanceof Uint8Array)g=i.UNSIGNED_BYTE;else if(u instanceof Uint8ClampedArray)g=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+u);return{buffer:d,type:g,bytesPerElement:u.BYTES_PER_ELEMENT,version:c.version}}function r(c,h,u){let f=h.array,d=h.updateRange;i.bindBuffer(u,c),d.count===-1?i.bufferSubData(u,0,f):(e?i.bufferSubData(u,d.offset*f.BYTES_PER_ELEMENT,f,d.offset,d.count):i.bufferSubData(u,d.offset*f.BYTES_PER_ELEMENT,f.subarray(d.offset,d.offset+d.count)),d.count=-1),h.onUploadCallback()}function a(c){return c.isInterleavedBufferAttribute&&(c=c.data),n.get(c)}function o(c){c.isInterleavedBufferAttribute&&(c=c.data);let h=n.get(c);h&&(i.deleteBuffer(h.buffer),n.delete(c))}function l(c,h){if(c.isGLBufferAttribute){let f=n.get(c);(!f||f.version<c.version)&&n.set(c,{buffer:c.buffer,type:c.type,bytesPerElement:c.elementSize,version:c.version});return}c.isInterleavedBufferAttribute&&(c=c.data);let u=n.get(c);u===void 0?n.set(c,s(c,h)):u.version<c.version&&(r(u.buffer,c,h),u.version=c.version)}return{get:a,remove:o,update:l}}var Ke=class i extends me{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,u=t/o,f=e/l,d=[],g=[],x=[],m=[];for(let p=0;p<h;p++){let M=p*f-a;for(let y=0;y<c;y++){let b=y*u-r;g.push(b,-M,0),x.push(0,0,1),m.push(y/o),m.push(1-p/l)}}for(let p=0;p<l;p++)for(let M=0;M<o;M++){let y=M+c*p,b=M+c*(p+1),w=M+1+c*(p+1),R=M+1+c*p;d.push(y,b,R),d.push(b,w,R)}this.setIndex(d),this.setAttribute("position",new qt(g,3)),this.setAttribute("normal",new qt(x,3)),this.setAttribute("uv",new qt(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}},Hd=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Gd=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Wd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Xd=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,qd=`#ifdef USE_ALPHATEST
	if ( diffuseColor.a < alphaTest ) discard;
#endif`,Yd=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,$d=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometry.normal, geometry.viewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Zd=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Jd=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,jd=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Kd=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Qd=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,tp=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = dFdx( surf_pos.xyz );
		vec3 vSigmaY = dFdy( surf_pos.xyz );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,ep=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#pragma unroll_loop_start
	for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
		plane = clippingPlanes[ i ];
		if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
	}
	#pragma unroll_loop_end
	#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
		bool clipped = true;
		#pragma unroll_loop_start
		for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
		}
		#pragma unroll_loop_end
		if ( clipped ) discard;
	#endif
#endif`,np=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,ip=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,sp=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,rp=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,ap=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,op=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	varying vec3 vColor;
#endif`,lp=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif`,cp=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
struct GeometricContext {
	vec3 position;
	vec3 normal;
	vec3 viewDir;
#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal;
#endif
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
float luminance( const in vec3 rgb ) {
	const vec3 weights = vec3( 0.2126729, 0.7151522, 0.0721750 );
	return dot( weights, rgb );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,hp=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_v0 0.339
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_v1 0.276
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_v4 0.046
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_v5 0.016
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_v6 0.0038
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,up=`vec3 transformedNormal = objectNormal;
#ifdef USE_INSTANCING
	mat3 m = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) );
	transformedNormal = m * transformedNormal;
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	vec3 transformedTangent = ( modelViewMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,fp=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,dp=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,pp=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,mp=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,gp="gl_FragColor = linearToOutputTexel( gl_FragColor );",xp=`vec4 LinearToLinear( in vec4 value ) {
	return value;
}
vec4 LinearTosRGB( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,yp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,_p=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,vp=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Mp=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,bp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,wp=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Sp=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Ep=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Ap=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Tp=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Rp=`#ifdef USE_LIGHTMAP
	vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
	vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
	reflectedLight.indirectDiffuse += lightMapIrradiance;
#endif`,Cp=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Pp=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Ip=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in GeometricContext geometry, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in GeometricContext geometry, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Lp=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
uniform vec3 lightProbe[ 9 ];
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	#if defined ( LEGACY_LIGHTS )
		if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {
			return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
		}
		return 1.0;
	#else
		float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
		if ( cutoffDistance > 0.0 ) {
			distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
		}
		return distanceFalloff;
	#endif
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, const in GeometricContext geometry, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in GeometricContext geometry, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometry.position;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in GeometricContext geometry, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometry.position;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Up=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Dp=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Op=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in GeometricContext geometry, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometry.normal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in GeometricContext geometry, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Np=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Fp=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in GeometricContext geometry, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometry.viewDir, geometry.normal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in GeometricContext geometry, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,zp=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( geometryNormal ) ), abs( dFdy( geometryNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	anisotropyV /= material.anisotropy;
	material.anisotropy = saturate( material.anisotropy );
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x - tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x + tbn[ 0 ] * anisotropyV.y;
#endif`,kp=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecular = vec3( 0.0 );
vec3 sheenSpecular = vec3( 0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometry.normal;
		vec3 viewDir = geometry.viewDir;
		vec3 position = geometry.position;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometry.clearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecular += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometry.viewDir, geometry.clearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecular += irradiance * BRDF_Sheen( directLight.direction, geometry.viewDir, geometry.normal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometry.viewDir, geometry.normal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecular += clearcoatRadiance * EnvironmentBRDF( geometry.clearcoatNormal, geometry.viewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecular += irradiance * material.sheenColor * IBLSheenBRDF( geometry.normal, geometry.viewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometry.normal, geometry.viewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometry.normal, geometry.viewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Bp=`
GeometricContext geometry;
geometry.position = - vViewPosition;
geometry.normal = normal;
geometry.viewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
#ifdef USE_CLEARCOAT
	geometry.clearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometry.viewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometry, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometry, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, geometry, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	irradiance += getLightProbeIrradiance( lightProbe, geometry.normal );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometry.normal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Vp=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometry.normal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometry.viewDir, geometry.normal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometry.viewDir, geometry.normal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometry.viewDir, geometry.clearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Hp=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometry, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometry, material, reflectedLight );
#endif`,Gp=`#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	gl_FragDepthEXT = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Wp=`#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Xp=`#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		varying float vFragDepth;
		varying float vIsPerspective;
	#else
		uniform float logDepthBufFC;
	#endif
#endif`,qp=`#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		vFragDepth = 1.0 + gl_Position.w;
		vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
	#else
		if ( isPerspectiveMatrix( projectionMatrix ) ) {
			gl_Position.z = log2( max( EPSILON, gl_Position.w + 1.0 ) ) * logDepthBufFC - 1.0;
			gl_Position.z *= gl_Position.w;
		}
	#endif
#endif`,Yp=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
	
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,$p=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Zp=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Jp=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,jp=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Kp=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Qp=`#if defined( USE_MORPHCOLORS ) && defined( MORPHTARGETS_TEXTURE )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,tm=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		objectNormal += morphNormal0 * morphTargetInfluences[ 0 ];
		objectNormal += morphNormal1 * morphTargetInfluences[ 1 ];
		objectNormal += morphNormal2 * morphTargetInfluences[ 2 ];
		objectNormal += morphNormal3 * morphTargetInfluences[ 3 ];
	#endif
#endif`,em=`#ifdef USE_MORPHTARGETS
	uniform float morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
		uniform sampler2DArray morphTargetsTexture;
		uniform ivec2 morphTargetsTextureSize;
		vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
			int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
			int y = texelIndex / morphTargetsTextureSize.x;
			int x = texelIndex - y * morphTargetsTextureSize.x;
			ivec3 morphUV = ivec3( x, y, morphTargetIndex );
			return texelFetch( morphTargetsTexture, morphUV, 0 );
		}
	#else
		#ifndef USE_MORPHNORMALS
			uniform float morphTargetInfluences[ 8 ];
		#else
			uniform float morphTargetInfluences[ 4 ];
		#endif
	#endif
#endif`,nm=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		transformed += morphTarget0 * morphTargetInfluences[ 0 ];
		transformed += morphTarget1 * morphTargetInfluences[ 1 ];
		transformed += morphTarget2 * morphTargetInfluences[ 2 ];
		transformed += morphTarget3 * morphTargetInfluences[ 3 ];
		#ifndef USE_MORPHNORMALS
			transformed += morphTarget4 * morphTargetInfluences[ 4 ];
			transformed += morphTarget5 * morphTargetInfluences[ 5 ];
			transformed += morphTarget6 * morphTargetInfluences[ 6 ];
			transformed += morphTarget7 * morphTargetInfluences[ 7 ];
		#endif
	#endif
#endif`,im=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 geometryNormal = normal;`,sm=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,rm=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,am=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,om=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,lm=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,cm=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = geometryNormal;
#endif`,hm=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,um=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,fm=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,dm=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,pm=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;
const vec3 PackFactors = vec3( 256. * 256. * 256., 256. * 256., 256. );
const vec4 UnpackFactors = UnpackDownscale / vec4( PackFactors, 1. );
const float ShiftRight8 = 1. / 256.;
vec4 packDepthToRGBA( const in float v ) {
	vec4 r = vec4( fract( v * PackFactors ), v );
	r.yzw -= r.xyz * ShiftRight8;	return r * PackUpscale;
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors );
}
vec2 packDepthToRG( in highp float v ) {
	return packDepthToRGBA( v ).yx;
}
float unpackRGToDepth( const in highp vec2 v ) {
	return unpackRGBAToDepth( vec4( v.xy, 0.0, 0.0 ) );
}
vec4 pack2HalfToRGBA( vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,mm=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,gm=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,xm=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,ym=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,_m=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,vm=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Mm=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return shadow;
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
		vec3 lightToPosition = shadowCoord.xyz;
		float dp = ( length( lightToPosition ) - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );		dp += shadowBias;
		vec3 bd3D = normalize( lightToPosition );
		#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
			vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
			return (
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
			) * ( 1.0 / 9.0 );
		#else
			return texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
		#endif
	}
#endif`,bm=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,wm=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Sm=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Em=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Am=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	uniform int boneTextureSize;
	mat4 getBoneMatrix( const in float i ) {
		float j = i * 4.0;
		float x = mod( j, float( boneTextureSize ) );
		float y = floor( j / float( boneTextureSize ) );
		float dx = 1.0 / float( boneTextureSize );
		float dy = 1.0 / float( boneTextureSize );
		y = dy * ( y + 0.5 );
		vec4 v1 = texture2D( boneTexture, vec2( dx * ( x + 0.5 ), y ) );
		vec4 v2 = texture2D( boneTexture, vec2( dx * ( x + 1.5 ), y ) );
		vec4 v3 = texture2D( boneTexture, vec2( dx * ( x + 2.5 ), y ) );
		vec4 v4 = texture2D( boneTexture, vec2( dx * ( x + 3.5 ), y ) );
		mat4 bone = mat4( v1, v2, v3, v4 );
		return bone;
	}
#endif`,Tm=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Rm=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Cm=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Pm=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Im=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Lm=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 OptimizedCineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Um=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Dm=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
		vec3 refractedRayExit = position + transmissionRay;
		vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
		vec2 refractionCoords = ndcPos.xy / ndcPos.w;
		refractionCoords += 1.0;
		refractionCoords /= 2.0;
		vec4 transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
		vec3 transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Om=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Nm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Fm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,zm=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,km=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Bm=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Vm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Hm=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Gm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Wm=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Xm=`#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,qm=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#endif
}`,Ym=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,$m=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Zm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Jm=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,jm=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Km=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Qm=`#include <common>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,tg=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,eg=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ng=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ig=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,sg=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,rg=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,ag=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), opacity );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,og=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,lg=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,cg=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,hg=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecular;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometry.clearcoatNormal, geometry.viewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + clearcoatSpecular * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ug=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,fg=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,dg=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,pg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,mg=`#include <common>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,gg=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,xg=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec2 scale;
	scale.x = length( vec3( modelMatrix[ 0 ].x, modelMatrix[ 0 ].y, modelMatrix[ 0 ].z ) );
	scale.y = length( vec3( modelMatrix[ 1 ].x, modelMatrix[ 1 ].y, modelMatrix[ 1 ].z ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,yg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Lt={alphahash_fragment:Hd,alphahash_pars_fragment:Gd,alphamap_fragment:Wd,alphamap_pars_fragment:Xd,alphatest_fragment:qd,alphatest_pars_fragment:Yd,aomap_fragment:$d,aomap_pars_fragment:Zd,begin_vertex:Jd,beginnormal_vertex:jd,bsdfs:Kd,iridescence_fragment:Qd,bumpmap_pars_fragment:tp,clipping_planes_fragment:ep,clipping_planes_pars_fragment:np,clipping_planes_pars_vertex:ip,clipping_planes_vertex:sp,color_fragment:rp,color_pars_fragment:ap,color_pars_vertex:op,color_vertex:lp,common:cp,cube_uv_reflection_fragment:hp,defaultnormal_vertex:up,displacementmap_pars_vertex:fp,displacementmap_vertex:dp,emissivemap_fragment:pp,emissivemap_pars_fragment:mp,colorspace_fragment:gp,colorspace_pars_fragment:xp,envmap_fragment:yp,envmap_common_pars_fragment:_p,envmap_pars_fragment:vp,envmap_pars_vertex:Mp,envmap_physical_pars_fragment:Up,envmap_vertex:bp,fog_vertex:wp,fog_pars_vertex:Sp,fog_fragment:Ep,fog_pars_fragment:Ap,gradientmap_pars_fragment:Tp,lightmap_fragment:Rp,lightmap_pars_fragment:Cp,lights_lambert_fragment:Pp,lights_lambert_pars_fragment:Ip,lights_pars_begin:Lp,lights_toon_fragment:Dp,lights_toon_pars_fragment:Op,lights_phong_fragment:Np,lights_phong_pars_fragment:Fp,lights_physical_fragment:zp,lights_physical_pars_fragment:kp,lights_fragment_begin:Bp,lights_fragment_maps:Vp,lights_fragment_end:Hp,logdepthbuf_fragment:Gp,logdepthbuf_pars_fragment:Wp,logdepthbuf_pars_vertex:Xp,logdepthbuf_vertex:qp,map_fragment:Yp,map_pars_fragment:$p,map_particle_fragment:Zp,map_particle_pars_fragment:Jp,metalnessmap_fragment:jp,metalnessmap_pars_fragment:Kp,morphcolor_vertex:Qp,morphnormal_vertex:tm,morphtarget_pars_vertex:em,morphtarget_vertex:nm,normal_fragment_begin:im,normal_fragment_maps:sm,normal_pars_fragment:rm,normal_pars_vertex:am,normal_vertex:om,normalmap_pars_fragment:lm,clearcoat_normal_fragment_begin:cm,clearcoat_normal_fragment_maps:hm,clearcoat_pars_fragment:um,iridescence_pars_fragment:fm,opaque_fragment:dm,packing:pm,premultiplied_alpha_fragment:mm,project_vertex:gm,dithering_fragment:xm,dithering_pars_fragment:ym,roughnessmap_fragment:_m,roughnessmap_pars_fragment:vm,shadowmap_pars_fragment:Mm,shadowmap_pars_vertex:bm,shadowmap_vertex:wm,shadowmask_pars_fragment:Sm,skinbase_vertex:Em,skinning_pars_vertex:Am,skinning_vertex:Tm,skinnormal_vertex:Rm,specularmap_fragment:Cm,specularmap_pars_fragment:Pm,tonemapping_fragment:Im,tonemapping_pars_fragment:Lm,transmission_fragment:Um,transmission_pars_fragment:Dm,uv_pars_fragment:Om,uv_pars_vertex:Nm,uv_vertex:Fm,worldpos_vertex:zm,background_vert:km,background_frag:Bm,backgroundCube_vert:Vm,backgroundCube_frag:Hm,cube_vert:Gm,cube_frag:Wm,depth_vert:Xm,depth_frag:qm,distanceRGBA_vert:Ym,distanceRGBA_frag:$m,equirect_vert:Zm,equirect_frag:Jm,linedashed_vert:jm,linedashed_frag:Km,meshbasic_vert:Qm,meshbasic_frag:tg,meshlambert_vert:eg,meshlambert_frag:ng,meshmatcap_vert:ig,meshmatcap_frag:sg,meshnormal_vert:rg,meshnormal_frag:ag,meshphong_vert:og,meshphong_frag:lg,meshphysical_vert:cg,meshphysical_frag:hg,meshtoon_vert:ug,meshtoon_frag:fg,points_vert:dg,points_frag:pg,shadow_vert:mg,shadow_frag:gg,sprite_vert:xg,sprite_frag:yg},rt={common:{diffuse:{value:new Ct(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Nt},alphaMap:{value:null},alphaMapTransform:{value:new Nt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Nt}},envmap:{envMap:{value:null},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Nt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Nt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Nt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Nt},normalScale:{value:new Ht(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Nt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Nt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Nt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Nt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ct(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Ct(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Nt},alphaTest:{value:0},uvTransform:{value:new Nt}},sprite:{diffuse:{value:new Ct(16777215)},opacity:{value:1},center:{value:new Ht(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Nt},alphaMap:{value:null},alphaMapTransform:{value:new Nt},alphaTest:{value:0}}},hn={basic:{uniforms:Ne([rt.common,rt.specularmap,rt.envmap,rt.aomap,rt.lightmap,rt.fog]),vertexShader:Lt.meshbasic_vert,fragmentShader:Lt.meshbasic_frag},lambert:{uniforms:Ne([rt.common,rt.specularmap,rt.envmap,rt.aomap,rt.lightmap,rt.emissivemap,rt.bumpmap,rt.normalmap,rt.displacementmap,rt.fog,rt.lights,{emissive:{value:new Ct(0)}}]),vertexShader:Lt.meshlambert_vert,fragmentShader:Lt.meshlambert_frag},phong:{uniforms:Ne([rt.common,rt.specularmap,rt.envmap,rt.aomap,rt.lightmap,rt.emissivemap,rt.bumpmap,rt.normalmap,rt.displacementmap,rt.fog,rt.lights,{emissive:{value:new Ct(0)},specular:{value:new Ct(1118481)},shininess:{value:30}}]),vertexShader:Lt.meshphong_vert,fragmentShader:Lt.meshphong_frag},standard:{uniforms:Ne([rt.common,rt.envmap,rt.aomap,rt.lightmap,rt.emissivemap,rt.bumpmap,rt.normalmap,rt.displacementmap,rt.roughnessmap,rt.metalnessmap,rt.fog,rt.lights,{emissive:{value:new Ct(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Lt.meshphysical_vert,fragmentShader:Lt.meshphysical_frag},toon:{uniforms:Ne([rt.common,rt.aomap,rt.lightmap,rt.emissivemap,rt.bumpmap,rt.normalmap,rt.displacementmap,rt.gradientmap,rt.fog,rt.lights,{emissive:{value:new Ct(0)}}]),vertexShader:Lt.meshtoon_vert,fragmentShader:Lt.meshtoon_frag},matcap:{uniforms:Ne([rt.common,rt.bumpmap,rt.normalmap,rt.displacementmap,rt.fog,{matcap:{value:null}}]),vertexShader:Lt.meshmatcap_vert,fragmentShader:Lt.meshmatcap_frag},points:{uniforms:Ne([rt.points,rt.fog]),vertexShader:Lt.points_vert,fragmentShader:Lt.points_frag},dashed:{uniforms:Ne([rt.common,rt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Lt.linedashed_vert,fragmentShader:Lt.linedashed_frag},depth:{uniforms:Ne([rt.common,rt.displacementmap]),vertexShader:Lt.depth_vert,fragmentShader:Lt.depth_frag},normal:{uniforms:Ne([rt.common,rt.bumpmap,rt.normalmap,rt.displacementmap,{opacity:{value:1}}]),vertexShader:Lt.meshnormal_vert,fragmentShader:Lt.meshnormal_frag},sprite:{uniforms:Ne([rt.sprite,rt.fog]),vertexShader:Lt.sprite_vert,fragmentShader:Lt.sprite_frag},background:{uniforms:{uvTransform:{value:new Nt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Lt.background_vert,fragmentShader:Lt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1}},vertexShader:Lt.backgroundCube_vert,fragmentShader:Lt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Lt.cube_vert,fragmentShader:Lt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Lt.equirect_vert,fragmentShader:Lt.equirect_frag},distanceRGBA:{uniforms:Ne([rt.common,rt.displacementmap,{referencePosition:{value:new L},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Lt.distanceRGBA_vert,fragmentShader:Lt.distanceRGBA_frag},shadow:{uniforms:Ne([rt.lights,rt.fog,{color:{value:new Ct(0)},opacity:{value:1}}]),vertexShader:Lt.shadow_vert,fragmentShader:Lt.shadow_frag}};hn.physical={uniforms:Ne([hn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Nt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Nt},clearcoatNormalScale:{value:new Ht(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Nt},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Nt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Nt},sheen:{value:0},sheenColor:{value:new Ct(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Nt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Nt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Nt},transmissionSamplerSize:{value:new Ht},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Nt},attenuationDistance:{value:0},attenuationColor:{value:new Ct(0)},specularColor:{value:new Ct(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Nt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Nt},anisotropyVector:{value:new Ht},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Nt}}]),vertexShader:Lt.meshphysical_vert,fragmentShader:Lt.meshphysical_frag};var hr={r:0,b:0,g:0};function _g(i,t,e,n,s,r,a){let o=new Ct(0),l=r===!0?0:1,c,h,u=null,f=0,d=null;function g(m,p){let M=!1,y=p.isScene===!0?p.background:null;y&&y.isTexture&&(y=(p.backgroundBlurriness>0?e:t).get(y)),y===null?x(o,l):y&&y.isColor&&(x(y,1),M=!0);let b=i.xr.getEnvironmentBlendMode();b==="additive"?n.buffers.color.setClear(0,0,0,1,a):b==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,a),(i.autoClear||M)&&i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil),y&&(y.isCubeTexture||y.mapping===Ir)?(h===void 0&&(h=new Vt(new di(1,1,1),new le({name:"BackgroundCubeMaterial",uniforms:$i(hn.backgroundCube.uniforms),vertexShader:hn.backgroundCube.vertexShader,fragmentShader:hn.backgroundCube.fragmentShader,side:Ie,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(w,R,A){this.matrixWorld.copyPosition(A.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(h)),h.material.uniforms.envMap.value=y,h.material.uniforms.flipEnvMap.value=y.isCubeTexture&&y.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=p.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=p.backgroundIntensity,h.material.toneMapped=y.colorSpace!==ie,(u!==y||f!==y.version||d!==i.toneMapping)&&(h.material.needsUpdate=!0,u=y,f=y.version,d=i.toneMapping),h.layers.enableAll(),m.unshift(h,h.geometry,h.material,0,0,null)):y&&y.isTexture&&(c===void 0&&(c=new Vt(new Ke(2,2),new le({name:"BackgroundMaterial",uniforms:$i(hn.background.uniforms),vertexShader:hn.background.vertexShader,fragmentShader:hn.background.fragmentShader,side:un,depthTest:!1,depthWrite:!1,fog:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(c)),c.material.uniforms.t2D.value=y,c.material.uniforms.backgroundIntensity.value=p.backgroundIntensity,c.material.toneMapped=y.colorSpace!==ie,y.matrixAutoUpdate===!0&&y.updateMatrix(),c.material.uniforms.uvTransform.value.copy(y.matrix),(u!==y||f!==y.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,u=y,f=y.version,d=i.toneMapping),c.layers.enableAll(),m.unshift(c,c.geometry,c.material,0,0,null))}function x(m,p){m.getRGB(hr,Lh(i)),n.buffers.color.setClear(hr.r,hr.g,hr.b,p,a)}return{getClearColor:function(){return o},setClearColor:function(m,p=1){o.set(m),l=p,x(o,l)},getClearAlpha:function(){return l},setClearAlpha:function(m){l=m,x(o,l)},render:g}}function vg(i,t,e,n){let s=i.getParameter(i.MAX_VERTEX_ATTRIBS),r=n.isWebGL2?null:t.get("OES_vertex_array_object"),a=n.isWebGL2||r!==null,o={},l=m(null),c=l,h=!1;function u(z,k,j,B,G){let $=!1;if(a){let Z=x(B,j,k);c!==Z&&(c=Z,d(c.object)),$=p(z,B,j,G),$&&M(z,B,j,G)}else{let Z=k.wireframe===!0;(c.geometry!==B.id||c.program!==j.id||c.wireframe!==Z)&&(c.geometry=B.id,c.program=j.id,c.wireframe=Z,$=!0)}G!==null&&e.update(G,i.ELEMENT_ARRAY_BUFFER),($||h)&&(h=!1,P(z,k,j,B),G!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(G).buffer))}function f(){return n.isWebGL2?i.createVertexArray():r.createVertexArrayOES()}function d(z){return n.isWebGL2?i.bindVertexArray(z):r.bindVertexArrayOES(z)}function g(z){return n.isWebGL2?i.deleteVertexArray(z):r.deleteVertexArrayOES(z)}function x(z,k,j){let B=j.wireframe===!0,G=o[z.id];G===void 0&&(G={},o[z.id]=G);let $=G[k.id];$===void 0&&($={},G[k.id]=$);let Z=$[B];return Z===void 0&&(Z=m(f()),$[B]=Z),Z}function m(z){let k=[],j=[],B=[];for(let G=0;G<s;G++)k[G]=0,j[G]=0,B[G]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:k,enabledAttributes:j,attributeDivisors:B,object:z,attributes:{},index:null}}function p(z,k,j,B){let G=c.attributes,$=k.attributes,Z=0,I=j.getAttributes();for(let W in I)if(I[W].location>=0){let ht=G[W],ft=$[W];if(ft===void 0&&(W==="instanceMatrix"&&z.instanceMatrix&&(ft=z.instanceMatrix),W==="instanceColor"&&z.instanceColor&&(ft=z.instanceColor)),ht===void 0||ht.attribute!==ft||ft&&ht.data!==ft.data)return!0;Z++}return c.attributesNum!==Z||c.index!==B}function M(z,k,j,B){let G={},$=k.attributes,Z=0,I=j.getAttributes();for(let W in I)if(I[W].location>=0){let ht=$[W];ht===void 0&&(W==="instanceMatrix"&&z.instanceMatrix&&(ht=z.instanceMatrix),W==="instanceColor"&&z.instanceColor&&(ht=z.instanceColor));let ft={};ft.attribute=ht,ht&&ht.data&&(ft.data=ht.data),G[W]=ft,Z++}c.attributes=G,c.attributesNum=Z,c.index=B}function y(){let z=c.newAttributes;for(let k=0,j=z.length;k<j;k++)z[k]=0}function b(z){w(z,0)}function w(z,k){let j=c.newAttributes,B=c.enabledAttributes,G=c.attributeDivisors;j[z]=1,B[z]===0&&(i.enableVertexAttribArray(z),B[z]=1),G[z]!==k&&((n.isWebGL2?i:t.get("ANGLE_instanced_arrays"))[n.isWebGL2?"vertexAttribDivisor":"vertexAttribDivisorANGLE"](z,k),G[z]=k)}function R(){let z=c.newAttributes,k=c.enabledAttributes;for(let j=0,B=k.length;j<B;j++)k[j]!==z[j]&&(i.disableVertexAttribArray(j),k[j]=0)}function A(z,k,j,B,G,$,Z){Z===!0?i.vertexAttribIPointer(z,k,j,G,$):i.vertexAttribPointer(z,k,j,B,G,$)}function P(z,k,j,B){if(n.isWebGL2===!1&&(z.isInstancedMesh||B.isInstancedBufferGeometry)&&t.get("ANGLE_instanced_arrays")===null)return;y();let G=B.attributes,$=j.getAttributes(),Z=k.defaultAttributeValues;for(let I in $){let W=$[I];if(W.location>=0){let ot=G[I];if(ot===void 0&&(I==="instanceMatrix"&&z.instanceMatrix&&(ot=z.instanceMatrix),I==="instanceColor"&&z.instanceColor&&(ot=z.instanceColor)),ot!==void 0){let ht=ot.normalized,ft=ot.itemSize,vt=e.get(ot);if(vt===void 0)continue;let Tt=vt.buffer,Mt=vt.type,$t=vt.bytesPerElement,Be=n.isWebGL2===!0&&(Mt===i.INT||Mt===i.UNSIGNED_INT||ot.gpuType===Mh);if(ot.isInterleavedBufferAttribute){let Dt=ot.data,O=Dt.stride,Te=ot.offset;if(Dt.isInstancedInterleavedBuffer){for(let bt=0;bt<W.locationSize;bt++)w(W.location+bt,Dt.meshPerAttribute);z.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=Dt.meshPerAttribute*Dt.count)}else for(let bt=0;bt<W.locationSize;bt++)b(W.location+bt);i.bindBuffer(i.ARRAY_BUFFER,Tt);for(let bt=0;bt<W.locationSize;bt++)A(W.location+bt,ft/W.locationSize,Mt,ht,O*$t,(Te+ft/W.locationSize*bt)*$t,Be)}else{if(ot.isInstancedBufferAttribute){for(let Dt=0;Dt<W.locationSize;Dt++)w(W.location+Dt,ot.meshPerAttribute);z.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=ot.meshPerAttribute*ot.count)}else for(let Dt=0;Dt<W.locationSize;Dt++)b(W.location+Dt);i.bindBuffer(i.ARRAY_BUFFER,Tt);for(let Dt=0;Dt<W.locationSize;Dt++)A(W.location+Dt,ft/W.locationSize,Mt,ht,ft*$t,ft/W.locationSize*Dt*$t,Be)}}else if(Z!==void 0){let ht=Z[I];if(ht!==void 0)switch(ht.length){case 2:i.vertexAttrib2fv(W.location,ht);break;case 3:i.vertexAttrib3fv(W.location,ht);break;case 4:i.vertexAttrib4fv(W.location,ht);break;default:i.vertexAttrib1fv(W.location,ht)}}}}R()}function _(){J();for(let z in o){let k=o[z];for(let j in k){let B=k[j];for(let G in B)g(B[G].object),delete B[G];delete k[j]}delete o[z]}}function S(z){if(o[z.id]===void 0)return;let k=o[z.id];for(let j in k){let B=k[j];for(let G in B)g(B[G].object),delete B[G];delete k[j]}delete o[z.id]}function Y(z){for(let k in o){let j=o[k];if(j[z.id]===void 0)continue;let B=j[z.id];for(let G in B)g(B[G].object),delete B[G];delete j[z.id]}}function J(){D(),h=!0,c!==l&&(c=l,d(c.object))}function D(){l.geometry=null,l.program=null,l.wireframe=!1}return{setup:u,reset:J,resetDefaultState:D,dispose:_,releaseStatesOfGeometry:S,releaseStatesOfProgram:Y,initAttributes:y,enableAttribute:b,disableUnusedAttributes:R}}function Mg(i,t,e,n){let s=n.isWebGL2,r;function a(c){r=c}function o(c,h){i.drawArrays(r,c,h),e.update(h,r,1)}function l(c,h,u){if(u===0)return;let f,d;if(s)f=i,d="drawArraysInstanced";else if(f=t.get("ANGLE_instanced_arrays"),d="drawArraysInstancedANGLE",f===null){console.error("THREE.WebGLBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.");return}f[d](r,c,h,u),e.update(h,r,u)}this.setMode=a,this.render=o,this.renderInstances=l}function bg(i,t,e){let n;function s(){if(n!==void 0)return n;if(t.has("EXT_texture_filter_anisotropic")===!0){let A=t.get("EXT_texture_filter_anisotropic");n=i.getParameter(A.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n}function r(A){if(A==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";A="mediump"}return A==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let a=typeof WebGL2RenderingContext<"u"&&i.constructor.name==="WebGL2RenderingContext",o=e.precision!==void 0?e.precision:"highp",l=r(o);l!==o&&(console.warn("THREE.WebGLRenderer:",o,"not supported, using",l,"instead."),o=l);let c=a||t.has("WEBGL_draw_buffers"),h=e.logarithmicDepthBuffer===!0,u=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),f=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),d=i.getParameter(i.MAX_TEXTURE_SIZE),g=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),x=i.getParameter(i.MAX_VERTEX_ATTRIBS),m=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),p=i.getParameter(i.MAX_VARYING_VECTORS),M=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),y=f>0,b=a||t.has("OES_texture_float"),w=y&&b,R=a?i.getParameter(i.MAX_SAMPLES):0;return{isWebGL2:a,drawBuffers:c,getMaxAnisotropy:s,getMaxPrecision:r,precision:o,logarithmicDepthBuffer:h,maxTextures:u,maxVertexTextures:f,maxTextureSize:d,maxCubemapSize:g,maxAttributes:x,maxVertexUniforms:m,maxVaryings:p,maxFragmentUniforms:M,vertexTextures:y,floatFragmentTextures:b,floatVertexTextures:w,maxSamples:R}}function wg(i){let t=this,e=null,n=0,s=!1,r=!1,a=new An,o=new Nt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,f){let d=u.length!==0||f||n!==0||s;return s=f,n=u.length,d},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,f){e=h(u,f,0)},this.setState=function(u,f,d){let g=u.clippingPlanes,x=u.clipIntersection,m=u.clipShadows,p=i.get(u);if(!s||g===null||g.length===0||r&&!m)r?h(null):c();else{let M=r?0:n,y=M*4,b=p.clippingState||null;l.value=b,b=h(g,f,y,d);for(let w=0;w!==y;++w)b[w]=e[w];p.clippingState=b,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=M}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(u,f,d,g){let x=u!==null?u.length:0,m=null;if(x!==0){if(m=l.value,g!==!0||m===null){let p=d+x*4,M=f.matrixWorldInverse;o.getNormalMatrix(M),(m===null||m.length<p)&&(m=new Float32Array(p));for(let y=0,b=d;y!==x;++y,b+=4)a.copy(u[y]).applyMatrix4(M,o),a.normal.toArray(m,b),m[b+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=x,t.numIntersection=0,m}}function Sg(i){let t=new WeakMap;function e(a,o){return o===lo?a.mapping=Wi:o===co&&(a.mapping=Xi),a}function n(a){if(a&&a.isTexture&&a.isRenderTargetTexture===!1){let o=a.mapping;if(o===lo||o===co)if(t.has(a)){let l=t.get(a).texture;return e(l,a.mapping)}else{let l=a.image;if(l&&l.height>0){let c=new _o(l.height/2);return c.fromEquirectangularTexture(i,a),t.set(a,c),a.addEventListener("dispose",s),e(c.texture,a.mapping)}else return null}}return a}function s(a){let o=a.target;o.removeEventListener("dispose",s);let l=t.get(o);l!==void 0&&(t.delete(o),l.dispose())}function r(){t=new WeakMap}return{get:n,dispose:r}}var Er=class extends wr{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-t,a=n+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Vi=4,Zc=[.125,.215,.35,.446,.526,.582],ri=20,io=new Er,Jc=new Ct,so=null,si=(1+Math.sqrt(5))/2,ki=1/si,jc=[new L(1,1,1),new L(-1,1,1),new L(1,1,-1),new L(-1,1,-1),new L(0,si,ki),new L(0,si,-ki),new L(ki,0,si),new L(-ki,0,si),new L(si,ki,0),new L(-si,ki,0)],Zi=class{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(t,e=0,n=.1,s=100){so=this._renderer.getRenderTarget(),this._setSize(256);let r=this._allocateTargets();return r.depthBuffer=!0,this._sceneToCubeUV(t,n,s,r),e>0&&this._blur(r,0,0,e),this._applyPMREM(r),this._cleanup(r),r}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=th(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Qc(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodPlanes.length;t++)this._lodPlanes[t].dispose()}_cleanup(t){this._renderer.setRenderTarget(so),t.scissorTest=!1,ur(t,0,0,t.width,t.height)}_fromTexture(t,e){t.mapping===Wi||t.mapping===Xi?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),so=this._renderer.getRenderTarget();let n=e||this._allocateTargets();return this._textureToCubeUV(t,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let t=3*Math.max(this._cubeSize,112),e=4*this._cubeSize,n={magFilter:we,minFilter:we,generateMipmaps:!1,type:_s,format:je,colorSpace:fn,depthBuffer:!1},s=Kc(t,e,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==e){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Kc(t,e,n);let{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=Eg(r)),this._blurMaterial=Ag(r,t,e)}return s}_compileMaterial(t){let e=new Vt(this._lodPlanes[0],t);this._renderer.compile(e,io)}_sceneToCubeUV(t,e,n,s){let o=new ze(90,1,e,n),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],h=this._renderer,u=h.autoClear,f=h.toneMapping;h.getClearColor(Jc),h.toneMapping=Gn,h.autoClear=!1;let d=new fi({name:"PMREM.Background",side:Ie,depthWrite:!1,depthTest:!1}),g=new Vt(new di,d),x=!1,m=t.background;m?m.isColor&&(d.color.copy(m),t.background=null,x=!0):(d.color.copy(Jc),x=!0);for(let p=0;p<6;p++){let M=p%3;M===0?(o.up.set(0,l[p],0),o.lookAt(c[p],0,0)):M===1?(o.up.set(0,0,l[p]),o.lookAt(0,c[p],0)):(o.up.set(0,l[p],0),o.lookAt(0,0,c[p]));let y=this._cubeSize;ur(s,M*y,p>2?y:0,y,y),h.setRenderTarget(s),x&&h.render(g,o),h.render(t,o)}g.geometry.dispose(),g.material.dispose(),h.toneMapping=f,h.autoClear=u,t.background=m}_textureToCubeUV(t,e){let n=this._renderer,s=t.mapping===Wi||t.mapping===Xi;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=th()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Qc());let r=s?this._cubemapMaterial:this._equirectMaterial,a=new Vt(this._lodPlanes[0],r),o=r.uniforms;o.envMap.value=t;let l=this._cubeSize;ur(e,0,0,3*l,2*l),n.setRenderTarget(e),n.render(a,io)}_applyPMREM(t){let e=this._renderer,n=e.autoClear;e.autoClear=!1;for(let s=1;s<this._lodPlanes.length;s++){let r=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),a=jc[(s-1)%jc.length];this._blur(t,s-1,s,r,a)}e.autoClear=n}_blur(t,e,n,s,r){let a=this._pingPongRenderTarget;this._halfBlur(t,a,e,n,s,"latitudinal",r),this._halfBlur(a,t,n,n,s,"longitudinal",r)}_halfBlur(t,e,n,s,r,a,o){let l=this._renderer,c=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,u=new Vt(this._lodPlanes[s],c),f=c.uniforms,d=this._sizeLods[n]-1,g=isFinite(r)?Math.PI/(2*d):2*Math.PI/(2*ri-1),x=r/g,m=isFinite(r)?1+Math.floor(h*x):ri;m>ri&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${ri}`);let p=[],M=0;for(let A=0;A<ri;++A){let P=A/x,_=Math.exp(-P*P/2);p.push(_),A===0?M+=_:A<m&&(M+=2*_)}for(let A=0;A<p.length;A++)p[A]=p[A]/M;f.envMap.value=t.texture,f.samples.value=m,f.weights.value=p,f.latitudinal.value=a==="latitudinal",o&&(f.poleAxis.value=o);let{_lodMax:y}=this;f.dTheta.value=g,f.mipInt.value=y-n;let b=this._sizeLods[s],w=3*b*(s>y-Vi?s-y+Vi:0),R=4*(this._cubeSize-b);ur(e,w,R,3*b,2*b),l.setRenderTarget(e),l.render(u,io)}};function Eg(i){let t=[],e=[],n=[],s=i,r=i-Vi+1+Zc.length;for(let a=0;a<r;a++){let o=Math.pow(2,s);e.push(o);let l=1/o;a>i-Vi?l=Zc[a-i+Vi-1]:a===0&&(l=0),n.push(l);let c=1/(o-2),h=-c,u=1+c,f=[h,h,u,h,u,u,h,h,u,u,h,u],d=6,g=6,x=3,m=2,p=1,M=new Float32Array(x*g*d),y=new Float32Array(m*g*d),b=new Float32Array(p*g*d);for(let R=0;R<d;R++){let A=R%3*2/3-1,P=R>2?0:-1,_=[A,P,0,A+2/3,P,0,A+2/3,P+1,0,A,P,0,A+2/3,P+1,0,A,P+1,0];M.set(_,x*g*R),y.set(f,m*g*R);let S=[R,R,R,R,R,R];b.set(S,p*g*R)}let w=new me;w.setAttribute("position",new Se(M,x)),w.setAttribute("uv",new Se(y,m)),w.setAttribute("faceIndex",new Se(b,p)),t.push(w),s>Vi&&s--}return{lodPlanes:t,sizeLods:e,sigmas:n}}function Kc(i,t,e){let n=new Cn(i,t,e);return n.texture.mapping=Ir,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function ur(i,t,e,n,s){i.viewport.set(t,e,n,s),i.scissor.set(t,e,n,s)}function Ag(i,t,e){let n=new Float32Array(ri),s=new L(0,1,0);return new le({name:"SphericalGaussianBlur",defines:{n:ri,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:Zo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Vn,depthTest:!1,depthWrite:!1})}function Qc(){return new le({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Zo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Vn,depthTest:!1,depthWrite:!1})}function th(){return new le({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Zo(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Vn,depthTest:!1,depthWrite:!1})}function Zo(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Tg(i){let t=new WeakMap,e=null;function n(o){if(o&&o.isTexture){let l=o.mapping,c=l===lo||l===co,h=l===Wi||l===Xi;if(c||h)if(o.isRenderTargetTexture&&o.needsPMREMUpdate===!0){o.needsPMREMUpdate=!1;let u=t.get(o);return e===null&&(e=new Zi(i)),u=c?e.fromEquirectangular(o,u):e.fromCubemap(o,u),t.set(o,u),u.texture}else{if(t.has(o))return t.get(o).texture;{let u=o.image;if(c&&u&&u.height>0||h&&u&&s(u)){e===null&&(e=new Zi(i));let f=c?e.fromEquirectangular(o):e.fromCubemap(o);return t.set(o,f),o.addEventListener("dispose",r),f.texture}else return null}}}return o}function s(o){let l=0,c=6;for(let h=0;h<c;h++)o[h]!==void 0&&l++;return l===c}function r(o){let l=o.target;l.removeEventListener("dispose",r);let c=t.get(l);c!==void 0&&(t.delete(l),c.dispose())}function a(){t=new WeakMap,e!==null&&(e.dispose(),e=null)}return{get:n,dispose:a}}function Rg(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let s;switch(n){case"WEBGL_depth_texture":s=i.getExtension("WEBGL_depth_texture")||i.getExtension("MOZ_WEBGL_depth_texture")||i.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=i.getExtension("EXT_texture_filter_anisotropic")||i.getExtension("MOZ_EXT_texture_filter_anisotropic")||i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=i.getExtension("WEBGL_compressed_texture_s3tc")||i.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=i.getExtension("WEBGL_compressed_texture_pvrtc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=i.getExtension(n)}return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(n){n.isWebGL2?e("EXT_color_buffer_float"):(e("WEBGL_depth_texture"),e("OES_texture_float"),e("OES_texture_half_float"),e("OES_texture_half_float_linear"),e("OES_standard_derivatives"),e("OES_element_index_uint"),e("OES_vertex_array_object"),e("ANGLE_instanced_arrays")),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture")},get:function(n){let s=e(n);return s===null&&console.warn("THREE.WebGLRenderer: "+n+" extension not supported."),s}}}function Cg(i,t,e,n){let s={},r=new WeakMap;function a(u){let f=u.target;f.index!==null&&t.remove(f.index);for(let g in f.attributes)t.remove(f.attributes[g]);for(let g in f.morphAttributes){let x=f.morphAttributes[g];for(let m=0,p=x.length;m<p;m++)t.remove(x[m])}f.removeEventListener("dispose",a),delete s[f.id];let d=r.get(f);d&&(t.remove(d),r.delete(f)),n.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,e.memory.geometries--}function o(u,f){return s[f.id]===!0||(f.addEventListener("dispose",a),s[f.id]=!0,e.memory.geometries++),f}function l(u){let f=u.attributes;for(let g in f)t.update(f[g],i.ARRAY_BUFFER);let d=u.morphAttributes;for(let g in d){let x=d[g];for(let m=0,p=x.length;m<p;m++)t.update(x[m],i.ARRAY_BUFFER)}}function c(u){let f=[],d=u.index,g=u.attributes.position,x=0;if(d!==null){let M=d.array;x=d.version;for(let y=0,b=M.length;y<b;y+=3){let w=M[y+0],R=M[y+1],A=M[y+2];f.push(w,R,R,A,A,w)}}else if(g!==void 0){let M=g.array;x=g.version;for(let y=0,b=M.length/3-1;y<b;y+=3){let w=y+0,R=y+1,A=y+2;f.push(w,R,R,A,A,w)}}else return;let m=new(Ph(f)?br:Mr)(f,1);m.version=x;let p=r.get(u);p&&t.remove(p),r.set(u,m)}function h(u){let f=r.get(u);if(f){let d=u.index;d!==null&&f.version<d.version&&c(u)}else c(u);return r.get(u)}return{get:o,update:l,getWireframeAttribute:h}}function Pg(i,t,e,n){let s=n.isWebGL2,r;function a(f){r=f}let o,l;function c(f){o=f.type,l=f.bytesPerElement}function h(f,d){i.drawElements(r,d,o,f*l),e.update(d,r,1)}function u(f,d,g){if(g===0)return;let x,m;if(s)x=i,m="drawElementsInstanced";else if(x=t.get("ANGLE_instanced_arrays"),m="drawElementsInstancedANGLE",x===null){console.error("THREE.WebGLIndexedBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.");return}x[m](r,d,o,f*l,g),e.update(d,r,g)}this.setMode=a,this.setIndex=c,this.render=h,this.renderInstances=u}function Ig(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function Lg(i,t){return i[0]-t[0]}function Ug(i,t){return Math.abs(t[1])-Math.abs(i[1])}function Dg(i,t,e){let n={},s=new Float32Array(8),r=new WeakMap,a=new oe,o=[];for(let c=0;c<8;c++)o[c]=[c,0];function l(c,h,u){let f=c.morphTargetInfluences;if(t.isWebGL2===!0){let d=h.morphAttributes.position||h.morphAttributes.normal||h.morphAttributes.color,g=d!==void 0?d.length:0,x=r.get(h);if(x===void 0||x.count!==g){let z=function(){J.dispose(),r.delete(h),h.removeEventListener("dispose",z)};x!==void 0&&x.texture.dispose();let M=h.morphAttributes.position!==void 0,y=h.morphAttributes.normal!==void 0,b=h.morphAttributes.color!==void 0,w=h.morphAttributes.position||[],R=h.morphAttributes.normal||[],A=h.morphAttributes.color||[],P=0;M===!0&&(P=1),y===!0&&(P=2),b===!0&&(P=3);let _=h.attributes.position.count*P,S=1;_>t.maxTextureSize&&(S=Math.ceil(_/t.maxTextureSize),_=t.maxTextureSize);let Y=new Float32Array(_*S*4*g),J=new _r(Y,_,S,g);J.type=Bn,J.needsUpdate=!0;let D=P*4;for(let k=0;k<g;k++){let j=w[k],B=R[k],G=A[k],$=_*S*4*k;for(let Z=0;Z<j.count;Z++){let I=Z*D;M===!0&&(a.fromBufferAttribute(j,Z),Y[$+I+0]=a.x,Y[$+I+1]=a.y,Y[$+I+2]=a.z,Y[$+I+3]=0),y===!0&&(a.fromBufferAttribute(B,Z),Y[$+I+4]=a.x,Y[$+I+5]=a.y,Y[$+I+6]=a.z,Y[$+I+7]=0),b===!0&&(a.fromBufferAttribute(G,Z),Y[$+I+8]=a.x,Y[$+I+9]=a.y,Y[$+I+10]=a.z,Y[$+I+11]=G.itemSize===4?a.w:1)}}x={count:g,texture:J,size:new Ht(_,S)},r.set(h,x),h.addEventListener("dispose",z)}let m=0;for(let M=0;M<f.length;M++)m+=f[M];let p=h.morphTargetsRelative?1:1-m;u.getUniforms().setValue(i,"morphTargetBaseInfluence",p),u.getUniforms().setValue(i,"morphTargetInfluences",f),u.getUniforms().setValue(i,"morphTargetsTexture",x.texture,e),u.getUniforms().setValue(i,"morphTargetsTextureSize",x.size)}else{let d=f===void 0?0:f.length,g=n[h.id];if(g===void 0||g.length!==d){g=[];for(let y=0;y<d;y++)g[y]=[y,0];n[h.id]=g}for(let y=0;y<d;y++){let b=g[y];b[0]=y,b[1]=f[y]}g.sort(Ug);for(let y=0;y<8;y++)y<d&&g[y][1]?(o[y][0]=g[y][0],o[y][1]=g[y][1]):(o[y][0]=Number.MAX_SAFE_INTEGER,o[y][1]=0);o.sort(Lg);let x=h.morphAttributes.position,m=h.morphAttributes.normal,p=0;for(let y=0;y<8;y++){let b=o[y],w=b[0],R=b[1];w!==Number.MAX_SAFE_INTEGER&&R?(x&&h.getAttribute("morphTarget"+y)!==x[w]&&h.setAttribute("morphTarget"+y,x[w]),m&&h.getAttribute("morphNormal"+y)!==m[w]&&h.setAttribute("morphNormal"+y,m[w]),s[y]=R,p+=R):(x&&h.hasAttribute("morphTarget"+y)===!0&&h.deleteAttribute("morphTarget"+y),m&&h.hasAttribute("morphNormal"+y)===!0&&h.deleteAttribute("morphNormal"+y),s[y]=0)}let M=h.morphTargetsRelative?1:1-p;u.getUniforms().setValue(i,"morphTargetBaseInfluence",M),u.getUniforms().setValue(i,"morphTargetInfluences",s)}}return{update:l}}function Og(i,t,e,n){let s=new WeakMap;function r(l){let c=n.render.frame,h=l.geometry,u=t.get(l,h);if(s.get(u)!==c&&(t.update(u),s.set(u,c)),l.isInstancedMesh&&(l.hasEventListener("dispose",o)===!1&&l.addEventListener("dispose",o),s.get(l)!==c&&(e.update(l.instanceMatrix,i.ARRAY_BUFFER),l.instanceColor!==null&&e.update(l.instanceColor,i.ARRAY_BUFFER),s.set(l,c))),l.isSkinnedMesh){let f=l.skeleton;s.get(f)!==c&&(f.update(),s.set(f,c))}return u}function a(){s=new WeakMap}function o(l){let c=l.target;c.removeEventListener("dispose",o),e.remove(c.instanceMatrix),c.instanceColor!==null&&e.remove(c.instanceColor)}return{update:r,dispose:a}}var Dh=new Le,Oh=new _r,Nh=new go,Fh=new Sr,eh=[],nh=[],ih=new Float32Array(16),sh=new Float32Array(9),rh=new Float32Array(4);function es(i,t,e){let n=i[0];if(n<=0||n>0)return i;let s=t*e,r=eh[s];if(r===void 0&&(r=new Float32Array(s),eh[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function _e(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function ve(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function Ur(i,t){let e=nh[t];e===void 0&&(e=new Int32Array(t),nh[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function Ng(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function Fg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(_e(e,t))return;i.uniform2fv(this.addr,t),ve(e,t)}}function zg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(_e(e,t))return;i.uniform3fv(this.addr,t),ve(e,t)}}function kg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(_e(e,t))return;i.uniform4fv(this.addr,t),ve(e,t)}}function Bg(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(_e(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),ve(e,t)}else{if(_e(e,n))return;rh.set(n),i.uniformMatrix2fv(this.addr,!1,rh),ve(e,n)}}function Vg(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(_e(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),ve(e,t)}else{if(_e(e,n))return;sh.set(n),i.uniformMatrix3fv(this.addr,!1,sh),ve(e,n)}}function Hg(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(_e(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),ve(e,t)}else{if(_e(e,n))return;ih.set(n),i.uniformMatrix4fv(this.addr,!1,ih),ve(e,n)}}function Gg(i,t){let e=this.cache;e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function Wg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(_e(e,t))return;i.uniform2iv(this.addr,t),ve(e,t)}}function Xg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(_e(e,t))return;i.uniform3iv(this.addr,t),ve(e,t)}}function qg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(_e(e,t))return;i.uniform4iv(this.addr,t),ve(e,t)}}function Yg(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function $g(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(_e(e,t))return;i.uniform2uiv(this.addr,t),ve(e,t)}}function Zg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(_e(e,t))return;i.uniform3uiv(this.addr,t),ve(e,t)}}function Jg(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(_e(e,t))return;i.uniform4uiv(this.addr,t),ve(e,t)}}function jg(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2D(t||Dh,s)}function Kg(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||Nh,s)}function Qg(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTextureCube(t||Fh,s)}function t0(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||Oh,s)}function e0(i){switch(i){case 5126:return Ng;case 35664:return Fg;case 35665:return zg;case 35666:return kg;case 35674:return Bg;case 35675:return Vg;case 35676:return Hg;case 5124:case 35670:return Gg;case 35667:case 35671:return Wg;case 35668:case 35672:return Xg;case 35669:case 35673:return qg;case 5125:return Yg;case 36294:return $g;case 36295:return Zg;case 36296:return Jg;case 35678:case 36198:case 36298:case 36306:case 35682:return jg;case 35679:case 36299:case 36307:return Kg;case 35680:case 36300:case 36308:case 36293:return Qg;case 36289:case 36303:case 36311:case 36292:return t0}}function n0(i,t){i.uniform1fv(this.addr,t)}function i0(i,t){let e=es(t,this.size,2);i.uniform2fv(this.addr,e)}function s0(i,t){let e=es(t,this.size,3);i.uniform3fv(this.addr,e)}function r0(i,t){let e=es(t,this.size,4);i.uniform4fv(this.addr,e)}function a0(i,t){let e=es(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function o0(i,t){let e=es(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function l0(i,t){let e=es(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function c0(i,t){i.uniform1iv(this.addr,t)}function h0(i,t){i.uniform2iv(this.addr,t)}function u0(i,t){i.uniform3iv(this.addr,t)}function f0(i,t){i.uniform4iv(this.addr,t)}function d0(i,t){i.uniform1uiv(this.addr,t)}function p0(i,t){i.uniform2uiv(this.addr,t)}function m0(i,t){i.uniform3uiv(this.addr,t)}function g0(i,t){i.uniform4uiv(this.addr,t)}function x0(i,t,e){let n=this.cache,s=t.length,r=Ur(e,s);_e(n,r)||(i.uniform1iv(this.addr,r),ve(n,r));for(let a=0;a!==s;++a)e.setTexture2D(t[a]||Dh,r[a])}function y0(i,t,e){let n=this.cache,s=t.length,r=Ur(e,s);_e(n,r)||(i.uniform1iv(this.addr,r),ve(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||Nh,r[a])}function _0(i,t,e){let n=this.cache,s=t.length,r=Ur(e,s);_e(n,r)||(i.uniform1iv(this.addr,r),ve(n,r));for(let a=0;a!==s;++a)e.setTextureCube(t[a]||Fh,r[a])}function v0(i,t,e){let n=this.cache,s=t.length,r=Ur(e,s);_e(n,r)||(i.uniform1iv(this.addr,r),ve(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||Oh,r[a])}function M0(i){switch(i){case 5126:return n0;case 35664:return i0;case 35665:return s0;case 35666:return r0;case 35674:return a0;case 35675:return o0;case 35676:return l0;case 5124:case 35670:return c0;case 35667:case 35671:return h0;case 35668:case 35672:return u0;case 35669:case 35673:return f0;case 5125:return d0;case 36294:return p0;case 36295:return m0;case 36296:return g0;case 35678:case 36198:case 36298:case 36306:case 35682:return x0;case 35679:case 36299:case 36307:return y0;case 35680:case 36300:case 36308:case 36293:return _0;case 36289:case 36303:case 36311:case 36292:return v0}}var vo=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.setValue=e0(e.type)}},Mo=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.size=e.size,this.setValue=M0(e.type)}},bo=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],n)}}},ro=/(\w+)(\])?(\[|\.)?/g;function ah(i,t){i.seq.push(t),i.map[t.id]=t}function b0(i,t,e){let n=i.name,s=n.length;for(ro.lastIndex=0;;){let r=ro.exec(n),a=ro.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){ah(e,c===void 0?new vo(o,i,t):new Mo(o,i,t));break}else{let u=e.map[o];u===void 0&&(u=new bo(o),ah(e,u)),e=u}}}var Gi=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let s=0;s<n;++s){let r=t.getActiveUniform(e,s),a=t.getUniformLocation(e,r.name);b0(r,a,this)}}setValue(t,e,n,s){let r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){let s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let n=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&n.push(a)}return n}};function oh(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var w0=0;function S0(i,t){let e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}function E0(i){switch(i){case fn:return["Linear","( value )"];case ie:return["sRGB","( value )"];default:return console.warn("THREE.WebGLProgram: Unsupported color space:",i),["Linear","( value )"]}}function lh(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),s=i.getShaderInfoLog(t).trim();if(n&&s==="")return"";let r=/ERROR: 0:(\d+)/.exec(s);if(r){let a=parseInt(r[1]);return e.toUpperCase()+`

`+s+`

`+S0(i.getShaderSource(t),a)}else return s}function A0(i,t){let e=E0(t);return"vec4 "+i+"( vec4 value ) { return LinearTo"+e[0]+e[1]+"; }"}function T0(i,t){let e;switch(t){case Hf:e="Linear";break;case Gf:e="Reinhard";break;case Wf:e="OptimizedCineon";break;case Yo:e="ACESFilmic";break;case Xf:e="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",t),e="Linear"}return"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}function R0(i){return[i.extensionDerivatives||i.envMapCubeUVHeight||i.bumpMap||i.normalMapTangentSpace||i.clearcoatNormalMap||i.flatShading||i.shaderID==="physical"?"#extension GL_OES_standard_derivatives : enable":"",(i.extensionFragDepth||i.logarithmicDepthBuffer)&&i.rendererExtensionFragDepth?"#extension GL_EXT_frag_depth : enable":"",i.extensionDrawBuffers&&i.rendererExtensionDrawBuffers?"#extension GL_EXT_draw_buffers : require":"",(i.extensionShaderTextureLOD||i.envMap||i.transmission)&&i.rendererExtensionShaderTextureLod?"#extension GL_EXT_shader_texture_lod : enable":""].filter(ps).join(`
`)}function C0(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function P0(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(t,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function ps(i){return i!==""}function ch(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function hh(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var I0=/^[ \t]*#include +<([\w\d./]+)>/gm;function wo(i){return i.replace(I0,U0)}var L0=new Map([["encodings_fragment","colorspace_fragment"],["encodings_pars_fragment","colorspace_pars_fragment"],["output_fragment","opaque_fragment"]]);function U0(i,t){let e=Lt[t];if(e===void 0){let n=L0.get(t);if(n!==void 0)e=Lt[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,n);else throw new Error("Can not resolve #include <"+t+">")}return wo(e)}var D0=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function uh(i){return i.replace(D0,O0)}function O0(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function fh(i){let t="precision "+i.precision+` float;
precision `+i.precision+" int;";return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}function N0(i){let t="SHADOWMAP_TYPE_BASIC";return i.shadowMapType===yh?t="SHADOWMAP_TYPE_PCF":i.shadowMapType===wf?t="SHADOWMAP_TYPE_PCF_SOFT":i.shadowMapType===En&&(t="SHADOWMAP_TYPE_VSM"),t}function F0(i){let t="ENVMAP_TYPE_CUBE";if(i.envMap)switch(i.envMapMode){case Wi:case Xi:t="ENVMAP_TYPE_CUBE";break;case Ir:t="ENVMAP_TYPE_CUBE_UV";break}return t}function z0(i){let t="ENVMAP_MODE_REFLECTION";return i.envMap&&i.envMapMode===Xi&&(t="ENVMAP_MODE_REFRACTION"),t}function k0(i){let t="ENVMAP_BLENDING_NONE";if(i.envMap)switch(i.combine){case _h:t="ENVMAP_BLENDING_MULTIPLY";break;case Bf:t="ENVMAP_BLENDING_MIX";break;case Vf:t="ENVMAP_BLENDING_ADD";break}return t}function B0(i){let t=i.envMapCubeUVHeight;if(t===null)return null;let e=Math.log2(t)-2,n=1/t;return{texelWidth:1/(3*Math.max(Math.pow(2,e),112)),texelHeight:n,maxMip:e}}function V0(i,t,e,n){let s=i.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=N0(e),c=F0(e),h=z0(e),u=k0(e),f=B0(e),d=e.isWebGL2?"":R0(e),g=C0(r),x=s.createProgram(),m,p,M=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g].filter(ps).join(`
`),m.length>0&&(m+=`
`),p=[d,"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g].filter(ps).join(`
`),p.length>0&&(p+=`
`)):(m=[fh(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g,e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors&&e.isWebGL2?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0&&e.isWebGL2?"#define MORPHTARGETS_TEXTURE":"",e.morphTargetsCount>0&&e.isWebGL2?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0&&e.isWebGL2?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.useLegacyLights?"#define LEGACY_LIGHTS":"",e.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",e.logarithmicDepthBuffer&&e.rendererExtensionFragDepth?"#define USE_LOGDEPTHBUF_EXT":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#if ( defined( USE_MORPHTARGETS ) && ! defined( MORPHTARGETS_TEXTURE ) )","	attribute vec3 morphTarget0;","	attribute vec3 morphTarget1;","	attribute vec3 morphTarget2;","	attribute vec3 morphTarget3;","	#ifdef USE_MORPHNORMALS","		attribute vec3 morphNormal0;","		attribute vec3 morphNormal1;","		attribute vec3 morphNormal2;","		attribute vec3 morphNormal3;","	#else","		attribute vec3 morphTarget4;","		attribute vec3 morphTarget5;","		attribute vec3 morphTarget6;","		attribute vec3 morphTarget7;","	#endif","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ps).join(`
`),p=[d,fh(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",f?"#define CUBEUV_TEXEL_WIDTH "+f.texelWidth:"",f?"#define CUBEUV_TEXEL_HEIGHT "+f.texelHeight:"",f?"#define CUBEUV_MAX_MIP "+f.maxMip+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.useLegacyLights?"#define LEGACY_LIGHTS":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",e.logarithmicDepthBuffer&&e.rendererExtensionFragDepth?"#define USE_LOGDEPTHBUF_EXT":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Gn?"#define TONE_MAPPING":"",e.toneMapping!==Gn?Lt.tonemapping_pars_fragment:"",e.toneMapping!==Gn?T0("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Lt.colorspace_pars_fragment,A0("linearToOutputTexel",e.outputColorSpace),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(ps).join(`
`)),a=wo(a),a=ch(a,e),a=hh(a,e),o=wo(o),o=ch(o,e),o=hh(o,e),a=uh(a),o=uh(o),e.isWebGL2&&e.isRawShaderMaterial!==!0&&(M=`#version 300 es
`,m=["precision mediump sampler2DArray;","#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+m,p=["#define varying in",e.glslVersion===Uc?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Uc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let y=M+m+a,b=M+p+o,w=oh(s,s.VERTEX_SHADER,y),R=oh(s,s.FRAGMENT_SHADER,b);if(s.attachShader(x,w),s.attachShader(x,R),e.index0AttributeName!==void 0?s.bindAttribLocation(x,0,e.index0AttributeName):e.morphTargets===!0&&s.bindAttribLocation(x,0,"position"),s.linkProgram(x),i.debug.checkShaderErrors){let _=s.getProgramInfoLog(x).trim(),S=s.getShaderInfoLog(w).trim(),Y=s.getShaderInfoLog(R).trim(),J=!0,D=!0;if(s.getProgramParameter(x,s.LINK_STATUS)===!1)if(J=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,x,w,R);else{let z=lh(s,w,"vertex"),k=lh(s,R,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(x,s.VALIDATE_STATUS)+`

Program Info Log: `+_+`
`+z+`
`+k)}else _!==""?console.warn("THREE.WebGLProgram: Program Info Log:",_):(S===""||Y==="")&&(D=!1);D&&(this.diagnostics={runnable:J,programLog:_,vertexShader:{log:S,prefix:m},fragmentShader:{log:Y,prefix:p}})}s.deleteShader(w),s.deleteShader(R);let A;this.getUniforms=function(){return A===void 0&&(A=new Gi(s,x)),A};let P;return this.getAttributes=function(){return P===void 0&&(P=P0(s,x)),P},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(x),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=w0++,this.cacheKey=t,this.usedTimes=1,this.program=x,this.vertexShader=w,this.fragmentShader=R,this}var H0=0,So=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t){let e=t.vertexShader,n=t.fragmentShader,s=this._getShaderStage(e),r=this._getShaderStage(n),a=this._getShaderCacheForMaterial(t);return a.has(s)===!1&&(a.add(s),s.usedTimes++),a.has(r)===!1&&(a.add(r),r.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderID(t){return this._getShaderStage(t.vertexShader).id}getFragmentShaderID(t){return this._getShaderStage(t.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new Eo(t),e.set(t,n)),n}},Eo=class{constructor(t){this.id=H0++,this.code=t,this.usedTimes=0}};function G0(i,t,e,n,s,r,a){let o=new vr,l=new So,c=[],h=s.isWebGL2,u=s.logarithmicDepthBuffer,f=s.vertexTextures,d=s.precision,g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function x(_){return _===0?"uv":`uv${_}`}function m(_,S,Y,J,D){let z=J.fog,k=D.geometry,j=_.isMeshStandardMaterial?J.environment:null,B=(_.isMeshStandardMaterial?e:t).get(_.envMap||j),G=B&&B.mapping===Ir?B.image.height:null,$=g[_.type];_.precision!==null&&(d=s.getMaxPrecision(_.precision),d!==_.precision&&console.warn("THREE.WebGLProgram.getParameters:",_.precision,"not supported, using",d,"instead."));let Z=k.morphAttributes.position||k.morphAttributes.normal||k.morphAttributes.color,I=Z!==void 0?Z.length:0,W=0;k.morphAttributes.position!==void 0&&(W=1),k.morphAttributes.normal!==void 0&&(W=2),k.morphAttributes.color!==void 0&&(W=3);let ot,ht,ft,vt;if($){let ee=hn[$];ot=ee.vertexShader,ht=ee.fragmentShader}else ot=_.vertexShader,ht=_.fragmentShader,l.update(_),ft=l.getVertexShaderID(_),vt=l.getFragmentShaderID(_);let Tt=i.getRenderTarget(),Mt=D.isInstancedMesh===!0,$t=!!_.map,Be=!!_.matcap,Dt=!!B,O=!!_.aoMap,Te=!!_.lightMap,bt=!!_.bumpMap,Pt=!!_.normalMap,At=!!_.displacementMap,se=!!_.emissiveMap,Bt=!!_.metalnessMap,Ot=!!_.roughnessMap,jt=_.anisotropy>0,Ee=_.clearcoat>0,Re=_.iridescence>0,T=_.sheen>0,v=_.transmission>0,F=jt&&!!_.anisotropyMap,et=Ee&&!!_.clearcoatMap,Q=Ee&&!!_.clearcoatNormalMap,nt=Ee&&!!_.clearcoatRoughnessMap,mt=Re&&!!_.iridescenceMap,it=Re&&!!_.iridescenceThicknessMap,H=T&&!!_.sheenColorMap,yt=T&&!!_.sheenRoughnessMap,gt=!!_.specularMap,xt=!!_.specularColorMap,dt=!!_.specularIntensityMap,pt=v&&!!_.transmissionMap,Ft=v&&!!_.thicknessMap,Qt=!!_.gradientMap,C=!!_.alphaMap,at=_.alphaTest>0,V=!!_.alphaHash,st=!!_.extensions,lt=!!k.attributes.uv1,Gt=!!k.attributes.uv2,re=!!k.attributes.uv3,ue=Gn;return _.toneMapped&&(Tt===null||Tt.isXRRenderTarget===!0)&&(ue=i.toneMapping),{isWebGL2:h,shaderID:$,shaderType:_.type,shaderName:_.name,vertexShader:ot,fragmentShader:ht,defines:_.defines,customVertexShaderID:ft,customFragmentShaderID:vt,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:d,instancing:Mt,instancingColor:Mt&&D.instanceColor!==null,supportsVertexTextures:f,outputColorSpace:Tt===null?i.outputColorSpace:Tt.isXRRenderTarget===!0?Tt.texture.colorSpace:fn,map:$t,matcap:Be,envMap:Dt,envMapMode:Dt&&B.mapping,envMapCubeUVHeight:G,aoMap:O,lightMap:Te,bumpMap:bt,normalMap:Pt,displacementMap:f&&At,emissiveMap:se,normalMapObjectSpace:Pt&&_.normalMapType===sd,normalMapTangentSpace:Pt&&_.normalMapType===Rh,metalnessMap:Bt,roughnessMap:Ot,anisotropy:jt,anisotropyMap:F,clearcoat:Ee,clearcoatMap:et,clearcoatNormalMap:Q,clearcoatRoughnessMap:nt,iridescence:Re,iridescenceMap:mt,iridescenceThicknessMap:it,sheen:T,sheenColorMap:H,sheenRoughnessMap:yt,specularMap:gt,specularColorMap:xt,specularIntensityMap:dt,transmission:v,transmissionMap:pt,thicknessMap:Ft,gradientMap:Qt,opaque:_.transparent===!1&&_.blending===Hn,alphaMap:C,alphaTest:at,alphaHash:V,combine:_.combine,mapUv:$t&&x(_.map.channel),aoMapUv:O&&x(_.aoMap.channel),lightMapUv:Te&&x(_.lightMap.channel),bumpMapUv:bt&&x(_.bumpMap.channel),normalMapUv:Pt&&x(_.normalMap.channel),displacementMapUv:At&&x(_.displacementMap.channel),emissiveMapUv:se&&x(_.emissiveMap.channel),metalnessMapUv:Bt&&x(_.metalnessMap.channel),roughnessMapUv:Ot&&x(_.roughnessMap.channel),anisotropyMapUv:F&&x(_.anisotropyMap.channel),clearcoatMapUv:et&&x(_.clearcoatMap.channel),clearcoatNormalMapUv:Q&&x(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:nt&&x(_.clearcoatRoughnessMap.channel),iridescenceMapUv:mt&&x(_.iridescenceMap.channel),iridescenceThicknessMapUv:it&&x(_.iridescenceThicknessMap.channel),sheenColorMapUv:H&&x(_.sheenColorMap.channel),sheenRoughnessMapUv:yt&&x(_.sheenRoughnessMap.channel),specularMapUv:gt&&x(_.specularMap.channel),specularColorMapUv:xt&&x(_.specularColorMap.channel),specularIntensityMapUv:dt&&x(_.specularIntensityMap.channel),transmissionMapUv:pt&&x(_.transmissionMap.channel),thicknessMapUv:Ft&&x(_.thicknessMap.channel),alphaMapUv:C&&x(_.alphaMap.channel),vertexTangents:!!k.attributes.tangent&&(Pt||jt),vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!k.attributes.color&&k.attributes.color.itemSize===4,vertexUv1s:lt,vertexUv2s:Gt,vertexUv3s:re,pointsUvs:D.isPoints===!0&&!!k.attributes.uv&&($t||C),fog:!!z,useFog:_.fog===!0,fogExp2:z&&z.isFogExp2,flatShading:_.flatShading===!0,sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:u,skinning:D.isSkinnedMesh===!0,morphTargets:k.morphAttributes.position!==void 0,morphNormals:k.morphAttributes.normal!==void 0,morphColors:k.morphAttributes.color!==void 0,morphTargetsCount:I,morphTextureStride:W,numDirLights:S.directional.length,numPointLights:S.point.length,numSpotLights:S.spot.length,numSpotLightMaps:S.spotLightMap.length,numRectAreaLights:S.rectArea.length,numHemiLights:S.hemi.length,numDirLightShadows:S.directionalShadowMap.length,numPointLightShadows:S.pointShadowMap.length,numSpotLightShadows:S.spotShadowMap.length,numSpotLightShadowsWithMaps:S.numSpotLightShadowsWithMaps,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:_.dithering,shadowMapEnabled:i.shadowMap.enabled&&Y.length>0,shadowMapType:i.shadowMap.type,toneMapping:ue,useLegacyLights:i._useLegacyLights,decodeVideoTexture:$t&&_.map.isVideoTexture===!0&&_.map.colorSpace===ie,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===ye,flipSided:_.side===Ie,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionDerivatives:st&&_.extensions.derivatives===!0,extensionFragDepth:st&&_.extensions.fragDepth===!0,extensionDrawBuffers:st&&_.extensions.drawBuffers===!0,extensionShaderTextureLOD:st&&_.extensions.shaderTextureLOD===!0,rendererExtensionFragDepth:h||n.has("EXT_frag_depth"),rendererExtensionDrawBuffers:h||n.has("WEBGL_draw_buffers"),rendererExtensionShaderTextureLod:h||n.has("EXT_shader_texture_lod"),customProgramCacheKey:_.customProgramCacheKey()}}function p(_){let S=[];if(_.shaderID?S.push(_.shaderID):(S.push(_.customVertexShaderID),S.push(_.customFragmentShaderID)),_.defines!==void 0)for(let Y in _.defines)S.push(Y),S.push(_.defines[Y]);return _.isRawShaderMaterial===!1&&(M(S,_),y(S,_),S.push(i.outputColorSpace)),S.push(_.customProgramCacheKey),S.join()}function M(_,S){_.push(S.precision),_.push(S.outputColorSpace),_.push(S.envMapMode),_.push(S.envMapCubeUVHeight),_.push(S.mapUv),_.push(S.alphaMapUv),_.push(S.lightMapUv),_.push(S.aoMapUv),_.push(S.bumpMapUv),_.push(S.normalMapUv),_.push(S.displacementMapUv),_.push(S.emissiveMapUv),_.push(S.metalnessMapUv),_.push(S.roughnessMapUv),_.push(S.anisotropyMapUv),_.push(S.clearcoatMapUv),_.push(S.clearcoatNormalMapUv),_.push(S.clearcoatRoughnessMapUv),_.push(S.iridescenceMapUv),_.push(S.iridescenceThicknessMapUv),_.push(S.sheenColorMapUv),_.push(S.sheenRoughnessMapUv),_.push(S.specularMapUv),_.push(S.specularColorMapUv),_.push(S.specularIntensityMapUv),_.push(S.transmissionMapUv),_.push(S.thicknessMapUv),_.push(S.combine),_.push(S.fogExp2),_.push(S.sizeAttenuation),_.push(S.morphTargetsCount),_.push(S.morphAttributeCount),_.push(S.numDirLights),_.push(S.numPointLights),_.push(S.numSpotLights),_.push(S.numSpotLightMaps),_.push(S.numHemiLights),_.push(S.numRectAreaLights),_.push(S.numDirLightShadows),_.push(S.numPointLightShadows),_.push(S.numSpotLightShadows),_.push(S.numSpotLightShadowsWithMaps),_.push(S.shadowMapType),_.push(S.toneMapping),_.push(S.numClippingPlanes),_.push(S.numClipIntersection),_.push(S.depthPacking)}function y(_,S){o.disableAll(),S.isWebGL2&&o.enable(0),S.supportsVertexTextures&&o.enable(1),S.instancing&&o.enable(2),S.instancingColor&&o.enable(3),S.matcap&&o.enable(4),S.envMap&&o.enable(5),S.normalMapObjectSpace&&o.enable(6),S.normalMapTangentSpace&&o.enable(7),S.clearcoat&&o.enable(8),S.iridescence&&o.enable(9),S.alphaTest&&o.enable(10),S.vertexColors&&o.enable(11),S.vertexAlphas&&o.enable(12),S.vertexUv1s&&o.enable(13),S.vertexUv2s&&o.enable(14),S.vertexUv3s&&o.enable(15),S.vertexTangents&&o.enable(16),S.anisotropy&&o.enable(17),_.push(o.mask),o.disableAll(),S.fog&&o.enable(0),S.useFog&&o.enable(1),S.flatShading&&o.enable(2),S.logarithmicDepthBuffer&&o.enable(3),S.skinning&&o.enable(4),S.morphTargets&&o.enable(5),S.morphNormals&&o.enable(6),S.morphColors&&o.enable(7),S.premultipliedAlpha&&o.enable(8),S.shadowMapEnabled&&o.enable(9),S.useLegacyLights&&o.enable(10),S.doubleSided&&o.enable(11),S.flipSided&&o.enable(12),S.useDepthPacking&&o.enable(13),S.dithering&&o.enable(14),S.transmission&&o.enable(15),S.sheen&&o.enable(16),S.opaque&&o.enable(17),S.pointsUvs&&o.enable(18),S.decodeVideoTexture&&o.enable(19),_.push(o.mask)}function b(_){let S=g[_.type],Y;if(S){let J=hn[S];Y=Nd.clone(J.uniforms)}else Y=_.uniforms;return Y}function w(_,S){let Y;for(let J=0,D=c.length;J<D;J++){let z=c[J];if(z.cacheKey===S){Y=z,++Y.usedTimes;break}}return Y===void 0&&(Y=new V0(i,S,_,r),c.push(Y)),Y}function R(_){if(--_.usedTimes===0){let S=c.indexOf(_);c[S]=c[c.length-1],c.pop(),_.destroy()}}function A(_){l.remove(_)}function P(){l.dispose()}return{getParameters:m,getProgramCacheKey:p,getUniforms:b,acquireProgram:w,releaseProgram:R,releaseShaderCache:A,programs:c,dispose:P}}function W0(){let i=new WeakMap;function t(r){let a=i.get(r);return a===void 0&&(a={},i.set(r,a)),a}function e(r){i.delete(r)}function n(r,a,o){i.get(r)[a]=o}function s(){i=new WeakMap}return{get:t,remove:e,update:n,dispose:s}}function X0(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.z!==t.z?i.z-t.z:i.id-t.id}function dh(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function ph(){let i=[],t=0,e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(u,f,d,g,x,m){let p=i[t];return p===void 0?(p={id:u.id,object:u,geometry:f,material:d,groupOrder:g,renderOrder:u.renderOrder,z:x,group:m},i[t]=p):(p.id=u.id,p.object=u,p.geometry=f,p.material=d,p.groupOrder=g,p.renderOrder=u.renderOrder,p.z=x,p.group=m),t++,p}function o(u,f,d,g,x,m){let p=a(u,f,d,g,x,m);d.transmission>0?n.push(p):d.transparent===!0?s.push(p):e.push(p)}function l(u,f,d,g,x,m){let p=a(u,f,d,g,x,m);d.transmission>0?n.unshift(p):d.transparent===!0?s.unshift(p):e.unshift(p)}function c(u,f){e.length>1&&e.sort(u||X0),n.length>1&&n.sort(f||dh),s.length>1&&s.sort(f||dh)}function h(){for(let u=t,f=i.length;u<f;u++){let d=i[u];if(d.id===null)break;d.id=null,d.object=null,d.geometry=null,d.material=null,d.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:o,unshift:l,finish:h,sort:c}}function q0(){let i=new WeakMap;function t(n,s){let r=i.get(n),a;return r===void 0?(a=new ph,i.set(n,[a])):s>=r.length?(a=new ph,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function Y0(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"DirectionalLight":e={direction:new L,color:new Ct};break;case"SpotLight":e={position:new L,direction:new L,color:new Ct,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new L,color:new Ct,distance:0,decay:0};break;case"HemisphereLight":e={direction:new L,skyColor:new Ct,groundColor:new Ct};break;case"RectAreaLight":e={color:new Ct,position:new L,halfWidth:new L,halfHeight:new L};break}return i[t.id]=e,e}}}function $0(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"DirectionalLight":e={shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ht};break;case"SpotLight":e={shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ht};break;case"PointLight":e={shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ht,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var Z0=0;function J0(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function j0(i,t){let e=new Y0,n=$0(),s={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0};for(let h=0;h<9;h++)s.probe.push(new L);let r=new L,a=new Jt,o=new Jt;function l(h,u){let f=0,d=0,g=0;for(let Y=0;Y<9;Y++)s.probe[Y].set(0,0,0);let x=0,m=0,p=0,M=0,y=0,b=0,w=0,R=0,A=0,P=0;h.sort(J0);let _=u===!0?Math.PI:1;for(let Y=0,J=h.length;Y<J;Y++){let D=h[Y],z=D.color,k=D.intensity,j=D.distance,B=D.shadow&&D.shadow.map?D.shadow.map.texture:null;if(D.isAmbientLight)f+=z.r*k*_,d+=z.g*k*_,g+=z.b*k*_;else if(D.isLightProbe)for(let G=0;G<9;G++)s.probe[G].addScaledVector(D.sh.coefficients[G],k);else if(D.isDirectionalLight){let G=e.get(D);if(G.color.copy(D.color).multiplyScalar(D.intensity*_),D.castShadow){let $=D.shadow,Z=n.get(D);Z.shadowBias=$.bias,Z.shadowNormalBias=$.normalBias,Z.shadowRadius=$.radius,Z.shadowMapSize=$.mapSize,s.directionalShadow[x]=Z,s.directionalShadowMap[x]=B,s.directionalShadowMatrix[x]=D.shadow.matrix,b++}s.directional[x]=G,x++}else if(D.isSpotLight){let G=e.get(D);G.position.setFromMatrixPosition(D.matrixWorld),G.color.copy(z).multiplyScalar(k*_),G.distance=j,G.coneCos=Math.cos(D.angle),G.penumbraCos=Math.cos(D.angle*(1-D.penumbra)),G.decay=D.decay,s.spot[p]=G;let $=D.shadow;if(D.map&&(s.spotLightMap[A]=D.map,A++,$.updateMatrices(D),D.castShadow&&P++),s.spotLightMatrix[p]=$.matrix,D.castShadow){let Z=n.get(D);Z.shadowBias=$.bias,Z.shadowNormalBias=$.normalBias,Z.shadowRadius=$.radius,Z.shadowMapSize=$.mapSize,s.spotShadow[p]=Z,s.spotShadowMap[p]=B,R++}p++}else if(D.isRectAreaLight){let G=e.get(D);G.color.copy(z).multiplyScalar(k),G.halfWidth.set(D.width*.5,0,0),G.halfHeight.set(0,D.height*.5,0),s.rectArea[M]=G,M++}else if(D.isPointLight){let G=e.get(D);if(G.color.copy(D.color).multiplyScalar(D.intensity*_),G.distance=D.distance,G.decay=D.decay,D.castShadow){let $=D.shadow,Z=n.get(D);Z.shadowBias=$.bias,Z.shadowNormalBias=$.normalBias,Z.shadowRadius=$.radius,Z.shadowMapSize=$.mapSize,Z.shadowCameraNear=$.camera.near,Z.shadowCameraFar=$.camera.far,s.pointShadow[m]=Z,s.pointShadowMap[m]=B,s.pointShadowMatrix[m]=D.shadow.matrix,w++}s.point[m]=G,m++}else if(D.isHemisphereLight){let G=e.get(D);G.skyColor.copy(D.color).multiplyScalar(k*_),G.groundColor.copy(D.groundColor).multiplyScalar(k*_),s.hemi[y]=G,y++}}M>0&&(t.isWebGL2||i.has("OES_texture_float_linear")===!0?(s.rectAreaLTC1=rt.LTC_FLOAT_1,s.rectAreaLTC2=rt.LTC_FLOAT_2):i.has("OES_texture_half_float_linear")===!0?(s.rectAreaLTC1=rt.LTC_HALF_1,s.rectAreaLTC2=rt.LTC_HALF_2):console.error("THREE.WebGLRenderer: Unable to use RectAreaLight. Missing WebGL extensions.")),s.ambient[0]=f,s.ambient[1]=d,s.ambient[2]=g;let S=s.hash;(S.directionalLength!==x||S.pointLength!==m||S.spotLength!==p||S.rectAreaLength!==M||S.hemiLength!==y||S.numDirectionalShadows!==b||S.numPointShadows!==w||S.numSpotShadows!==R||S.numSpotMaps!==A)&&(s.directional.length=x,s.spot.length=p,s.rectArea.length=M,s.point.length=m,s.hemi.length=y,s.directionalShadow.length=b,s.directionalShadowMap.length=b,s.pointShadow.length=w,s.pointShadowMap.length=w,s.spotShadow.length=R,s.spotShadowMap.length=R,s.directionalShadowMatrix.length=b,s.pointShadowMatrix.length=w,s.spotLightMatrix.length=R+A-P,s.spotLightMap.length=A,s.numSpotLightShadowsWithMaps=P,S.directionalLength=x,S.pointLength=m,S.spotLength=p,S.rectAreaLength=M,S.hemiLength=y,S.numDirectionalShadows=b,S.numPointShadows=w,S.numSpotShadows=R,S.numSpotMaps=A,s.version=Z0++)}function c(h,u){let f=0,d=0,g=0,x=0,m=0,p=u.matrixWorldInverse;for(let M=0,y=h.length;M<y;M++){let b=h[M];if(b.isDirectionalLight){let w=s.directional[f];w.direction.setFromMatrixPosition(b.matrixWorld),r.setFromMatrixPosition(b.target.matrixWorld),w.direction.sub(r),w.direction.transformDirection(p),f++}else if(b.isSpotLight){let w=s.spot[g];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(p),w.direction.setFromMatrixPosition(b.matrixWorld),r.setFromMatrixPosition(b.target.matrixWorld),w.direction.sub(r),w.direction.transformDirection(p),g++}else if(b.isRectAreaLight){let w=s.rectArea[x];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(p),o.identity(),a.copy(b.matrixWorld),a.premultiply(p),o.extractRotation(a),w.halfWidth.set(b.width*.5,0,0),w.halfHeight.set(0,b.height*.5,0),w.halfWidth.applyMatrix4(o),w.halfHeight.applyMatrix4(o),x++}else if(b.isPointLight){let w=s.point[d];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(p),d++}else if(b.isHemisphereLight){let w=s.hemi[m];w.direction.setFromMatrixPosition(b.matrixWorld),w.direction.transformDirection(p),m++}}}return{setup:l,setupView:c,state:s}}function mh(i,t){let e=new j0(i,t),n=[],s=[];function r(){n.length=0,s.length=0}function a(u){n.push(u)}function o(u){s.push(u)}function l(u){e.setup(n,u)}function c(u){e.setupView(n,u)}return{init:r,state:{lightsArray:n,shadowsArray:s,lights:e},setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function K0(i,t){let e=new WeakMap;function n(r,a=0){let o=e.get(r),l;return o===void 0?(l=new mh(i,t),e.set(r,[l])):a>=o.length?(l=new mh(i,t),o.push(l)):l=o[a],l}function s(){e=new WeakMap}return{get:n,dispose:s}}var Ao=class extends ui{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=nd,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},To=class extends ui{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}},Q0=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,tx=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function ex(i,t,e){let n=new Ms,s=new Ht,r=new Ht,a=new oe,o=new Ao({depthPacking:id}),l=new To,c={},h=e.maxTextureSize,u={[un]:Ie,[Ie]:un,[ye]:ye},f=new le({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ht},radius:{value:4}},vertexShader:Q0,fragmentShader:tx}),d=f.clone();d.defines.HORIZONTAL_PASS=1;let g=new me;g.setAttribute("position",new Se(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Vt(g,f),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=yh;let p=this.type;this.render=function(w,R,A){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||w.length===0)return;let P=i.getRenderTarget(),_=i.getActiveCubeFace(),S=i.getActiveMipmapLevel(),Y=i.state;Y.setBlending(Vn),Y.buffers.color.setClear(1,1,1,1),Y.buffers.depth.setTest(!0),Y.setScissorTest(!1);let J=p!==En&&this.type===En,D=p===En&&this.type!==En;for(let z=0,k=w.length;z<k;z++){let j=w[z],B=j.shadow;if(B===void 0){console.warn("THREE.WebGLShadowMap:",j,"has no shadow.");continue}if(B.autoUpdate===!1&&B.needsUpdate===!1)continue;s.copy(B.mapSize);let G=B.getFrameExtents();if(s.multiply(G),r.copy(B.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/G.x),s.x=r.x*G.x,B.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/G.y),s.y=r.y*G.y,B.mapSize.y=r.y)),B.map===null||J===!0||D===!0){let Z=this.type!==En?{minFilter:te,magFilter:te}:{};B.map!==null&&B.map.dispose(),B.map=new Cn(s.x,s.y,Z),B.map.texture.name=j.name+".shadowMap",B.camera.updateProjectionMatrix()}i.setRenderTarget(B.map),i.clear();let $=B.getViewportCount();for(let Z=0;Z<$;Z++){let I=B.getViewport(Z);a.set(r.x*I.x,r.y*I.y,r.x*I.z,r.y*I.w),Y.viewport(a),B.updateMatrices(j,Z),n=B.getFrustum(),b(R,A,B.camera,j,this.type)}B.isPointLightShadow!==!0&&this.type===En&&M(B,A),B.needsUpdate=!1}p=this.type,m.needsUpdate=!1,i.setRenderTarget(P,_,S)};function M(w,R){let A=t.update(x);f.defines.VSM_SAMPLES!==w.blurSamples&&(f.defines.VSM_SAMPLES=w.blurSamples,d.defines.VSM_SAMPLES=w.blurSamples,f.needsUpdate=!0,d.needsUpdate=!0),w.mapPass===null&&(w.mapPass=new Cn(s.x,s.y)),f.uniforms.shadow_pass.value=w.map.texture,f.uniforms.resolution.value=w.mapSize,f.uniforms.radius.value=w.radius,i.setRenderTarget(w.mapPass),i.clear(),i.renderBufferDirect(R,null,A,f,x,null),d.uniforms.shadow_pass.value=w.mapPass.texture,d.uniforms.resolution.value=w.mapSize,d.uniforms.radius.value=w.radius,i.setRenderTarget(w.map),i.clear(),i.renderBufferDirect(R,null,A,d,x,null)}function y(w,R,A,P){let _=null,S=A.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(S!==void 0)_=S;else if(_=A.isPointLight===!0?l:o,i.localClippingEnabled&&R.clipShadows===!0&&Array.isArray(R.clippingPlanes)&&R.clippingPlanes.length!==0||R.displacementMap&&R.displacementScale!==0||R.alphaMap&&R.alphaTest>0||R.map&&R.alphaTest>0){let Y=_.uuid,J=R.uuid,D=c[Y];D===void 0&&(D={},c[Y]=D);let z=D[J];z===void 0&&(z=_.clone(),D[J]=z),_=z}if(_.visible=R.visible,_.wireframe=R.wireframe,P===En?_.side=R.shadowSide!==null?R.shadowSide:R.side:_.side=R.shadowSide!==null?R.shadowSide:u[R.side],_.alphaMap=R.alphaMap,_.alphaTest=R.alphaTest,_.map=R.map,_.clipShadows=R.clipShadows,_.clippingPlanes=R.clippingPlanes,_.clipIntersection=R.clipIntersection,_.displacementMap=R.displacementMap,_.displacementScale=R.displacementScale,_.displacementBias=R.displacementBias,_.wireframeLinewidth=R.wireframeLinewidth,_.linewidth=R.linewidth,A.isPointLight===!0&&_.isMeshDistanceMaterial===!0){let Y=i.properties.get(_);Y.light=A}return _}function b(w,R,A,P,_){if(w.visible===!1)return;if(w.layers.test(R.layers)&&(w.isMesh||w.isLine||w.isPoints)&&(w.castShadow||w.receiveShadow&&_===En)&&(!w.frustumCulled||n.intersectsObject(w))){w.modelViewMatrix.multiplyMatrices(A.matrixWorldInverse,w.matrixWorld);let J=t.update(w),D=w.material;if(Array.isArray(D)){let z=J.groups;for(let k=0,j=z.length;k<j;k++){let B=z[k],G=D[B.materialIndex];if(G&&G.visible){let $=y(w,G,P,_);i.renderBufferDirect(A,null,J,$,w,B)}}}else if(D.visible){let z=y(w,D,P,_);i.renderBufferDirect(A,null,J,z,w,null)}}let Y=w.children;for(let J=0,D=Y.length;J<D;J++)b(Y[J],R,A,P,_)}}function nx(i,t,e){let n=e.isWebGL2;function s(){let C=!1,at=new oe,V=null,st=new oe(0,0,0,0);return{setMask:function(lt){V!==lt&&!C&&(i.colorMask(lt,lt,lt,lt),V=lt)},setLocked:function(lt){C=lt},setClear:function(lt,Gt,re,ue,Ln){Ln===!0&&(lt*=ue,Gt*=ue,re*=ue),at.set(lt,Gt,re,ue),st.equals(at)===!1&&(i.clearColor(lt,Gt,re,ue),st.copy(at))},reset:function(){C=!1,V=null,st.set(-1,0,0,0)}}}function r(){let C=!1,at=null,V=null,st=null;return{setTest:function(lt){lt?Tt(i.DEPTH_TEST):Mt(i.DEPTH_TEST)},setMask:function(lt){at!==lt&&!C&&(i.depthMask(lt),at=lt)},setFunc:function(lt){if(V!==lt){switch(lt){case Uf:i.depthFunc(i.NEVER);break;case Df:i.depthFunc(i.ALWAYS);break;case Of:i.depthFunc(i.LESS);break;case oo:i.depthFunc(i.LEQUAL);break;case Nf:i.depthFunc(i.EQUAL);break;case Ff:i.depthFunc(i.GEQUAL);break;case zf:i.depthFunc(i.GREATER);break;case kf:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}V=lt}},setLocked:function(lt){C=lt},setClear:function(lt){st!==lt&&(i.clearDepth(lt),st=lt)},reset:function(){C=!1,at=null,V=null,st=null}}}function a(){let C=!1,at=null,V=null,st=null,lt=null,Gt=null,re=null,ue=null,Ln=null;return{setTest:function(ee){C||(ee?Tt(i.STENCIL_TEST):Mt(i.STENCIL_TEST))},setMask:function(ee){at!==ee&&!C&&(i.stencilMask(ee),at=ee)},setFunc:function(ee,cn,Ue){(V!==ee||st!==cn||lt!==Ue)&&(i.stencilFunc(ee,cn,Ue),V=ee,st=cn,lt=Ue)},setOp:function(ee,cn,Ue){(Gt!==ee||re!==cn||ue!==Ue)&&(i.stencilOp(ee,cn,Ue),Gt=ee,re=cn,ue=Ue)},setLocked:function(ee){C=ee},setClear:function(ee){Ln!==ee&&(i.clearStencil(ee),Ln=ee)},reset:function(){C=!1,at=null,V=null,st=null,lt=null,Gt=null,re=null,ue=null,Ln=null}}}let o=new s,l=new r,c=new a,h=new WeakMap,u=new WeakMap,f={},d={},g=new WeakMap,x=[],m=null,p=!1,M=null,y=null,b=null,w=null,R=null,A=null,P=null,_=!1,S=null,Y=null,J=null,D=null,z=null,k=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),j=!1,B=0,G=i.getParameter(i.VERSION);G.indexOf("WebGL")!==-1?(B=parseFloat(/^WebGL (\d)/.exec(G)[1]),j=B>=1):G.indexOf("OpenGL ES")!==-1&&(B=parseFloat(/^OpenGL ES (\d)/.exec(G)[1]),j=B>=2);let $=null,Z={},I=i.getParameter(i.SCISSOR_BOX),W=i.getParameter(i.VIEWPORT),ot=new oe().fromArray(I),ht=new oe().fromArray(W);function ft(C,at,V,st){let lt=new Uint8Array(4),Gt=i.createTexture();i.bindTexture(C,Gt),i.texParameteri(C,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(C,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let re=0;re<V;re++)n&&(C===i.TEXTURE_3D||C===i.TEXTURE_2D_ARRAY)?i.texImage3D(at,0,i.RGBA,1,1,st,0,i.RGBA,i.UNSIGNED_BYTE,lt):i.texImage2D(at+re,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,lt);return Gt}let vt={};vt[i.TEXTURE_2D]=ft(i.TEXTURE_2D,i.TEXTURE_2D,1),vt[i.TEXTURE_CUBE_MAP]=ft(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),n&&(vt[i.TEXTURE_2D_ARRAY]=ft(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),vt[i.TEXTURE_3D]=ft(i.TEXTURE_3D,i.TEXTURE_3D,1,1)),o.setClear(0,0,0,1),l.setClear(1),c.setClear(0),Tt(i.DEPTH_TEST),l.setFunc(oo),At(!1),se(Kl),Tt(i.CULL_FACE),bt(Vn);function Tt(C){f[C]!==!0&&(i.enable(C),f[C]=!0)}function Mt(C){f[C]!==!1&&(i.disable(C),f[C]=!1)}function $t(C,at){return d[C]!==at?(i.bindFramebuffer(C,at),d[C]=at,n&&(C===i.DRAW_FRAMEBUFFER&&(d[i.FRAMEBUFFER]=at),C===i.FRAMEBUFFER&&(d[i.DRAW_FRAMEBUFFER]=at)),!0):!1}function Be(C,at){let V=x,st=!1;if(C)if(V=g.get(at),V===void 0&&(V=[],g.set(at,V)),C.isWebGLMultipleRenderTargets){let lt=C.texture;if(V.length!==lt.length||V[0]!==i.COLOR_ATTACHMENT0){for(let Gt=0,re=lt.length;Gt<re;Gt++)V[Gt]=i.COLOR_ATTACHMENT0+Gt;V.length=lt.length,st=!0}}else V[0]!==i.COLOR_ATTACHMENT0&&(V[0]=i.COLOR_ATTACHMENT0,st=!0);else V[0]!==i.BACK&&(V[0]=i.BACK,st=!0);st&&(e.isWebGL2?i.drawBuffers(V):t.get("WEBGL_draw_buffers").drawBuffersWEBGL(V))}function Dt(C){return m!==C?(i.useProgram(C),m=C,!0):!1}let O={[zn]:i.FUNC_ADD,[Sf]:i.FUNC_SUBTRACT,[Ef]:i.FUNC_REVERSE_SUBTRACT};if(n)O[nc]=i.MIN,O[ic]=i.MAX;else{let C=t.get("EXT_blend_minmax");C!==null&&(O[nc]=C.MIN_EXT,O[ic]=C.MAX_EXT)}let Te={[qo]:i.ZERO,[$n]:i.ONE,[Af]:i.SRC_COLOR,[Pr]:i.SRC_ALPHA,[Lf]:i.SRC_ALPHA_SATURATE,[Pf]:i.DST_COLOR,[Rf]:i.DST_ALPHA,[Tf]:i.ONE_MINUS_SRC_COLOR,[ts]:i.ONE_MINUS_SRC_ALPHA,[If]:i.ONE_MINUS_DST_COLOR,[Cf]:i.ONE_MINUS_DST_ALPHA};function bt(C,at,V,st,lt,Gt,re,ue){if(C===Vn){p===!0&&(Mt(i.BLEND),p=!1);return}if(p===!1&&(Tt(i.BLEND),p=!0),C!==gi){if(C!==M||ue!==_){if((y!==zn||R!==zn)&&(i.blendEquation(i.FUNC_ADD),y=zn,R=zn),ue)switch(C){case Hn:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ql:i.blendFunc(i.ONE,i.ONE);break;case tc:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case ec:i.blendFuncSeparate(i.ZERO,i.SRC_COLOR,i.ZERO,i.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",C);break}else switch(C){case Hn:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ql:i.blendFunc(i.SRC_ALPHA,i.ONE);break;case tc:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case ec:i.blendFunc(i.ZERO,i.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",C);break}b=null,w=null,A=null,P=null,M=C,_=ue}return}lt=lt||at,Gt=Gt||V,re=re||st,(at!==y||lt!==R)&&(i.blendEquationSeparate(O[at],O[lt]),y=at,R=lt),(V!==b||st!==w||Gt!==A||re!==P)&&(i.blendFuncSeparate(Te[V],Te[st],Te[Gt],Te[re]),b=V,w=st,A=Gt,P=re),M=C,_=!1}function Pt(C,at){C.side===ye?Mt(i.CULL_FACE):Tt(i.CULL_FACE);let V=C.side===Ie;at&&(V=!V),At(V),C.blending===Hn&&C.transparent===!1?bt(Vn):bt(C.blending,C.blendEquation,C.blendSrc,C.blendDst,C.blendEquationAlpha,C.blendSrcAlpha,C.blendDstAlpha,C.premultipliedAlpha),l.setFunc(C.depthFunc),l.setTest(C.depthTest),l.setMask(C.depthWrite),o.setMask(C.colorWrite);let st=C.stencilWrite;c.setTest(st),st&&(c.setMask(C.stencilWriteMask),c.setFunc(C.stencilFunc,C.stencilRef,C.stencilFuncMask),c.setOp(C.stencilFail,C.stencilZFail,C.stencilZPass)),Ot(C.polygonOffset,C.polygonOffsetFactor,C.polygonOffsetUnits),C.alphaToCoverage===!0?Tt(i.SAMPLE_ALPHA_TO_COVERAGE):Mt(i.SAMPLE_ALPHA_TO_COVERAGE)}function At(C){S!==C&&(C?i.frontFace(i.CW):i.frontFace(i.CCW),S=C)}function se(C){C!==Mf?(Tt(i.CULL_FACE),C!==Y&&(C===Kl?i.cullFace(i.BACK):C===bf?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Mt(i.CULL_FACE),Y=C}function Bt(C){C!==J&&(j&&i.lineWidth(C),J=C)}function Ot(C,at,V){C?(Tt(i.POLYGON_OFFSET_FILL),(D!==at||z!==V)&&(i.polygonOffset(at,V),D=at,z=V)):Mt(i.POLYGON_OFFSET_FILL)}function jt(C){C?Tt(i.SCISSOR_TEST):Mt(i.SCISSOR_TEST)}function Ee(C){C===void 0&&(C=i.TEXTURE0+k-1),$!==C&&(i.activeTexture(C),$=C)}function Re(C,at,V){V===void 0&&($===null?V=i.TEXTURE0+k-1:V=$);let st=Z[V];st===void 0&&(st={type:void 0,texture:void 0},Z[V]=st),(st.type!==C||st.texture!==at)&&($!==V&&(i.activeTexture(V),$=V),i.bindTexture(C,at||vt[C]),st.type=C,st.texture=at)}function T(){let C=Z[$];C!==void 0&&C.type!==void 0&&(i.bindTexture(C.type,null),C.type=void 0,C.texture=void 0)}function v(){try{i.compressedTexImage2D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function F(){try{i.compressedTexImage3D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function et(){try{i.texSubImage2D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function Q(){try{i.texSubImage3D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function nt(){try{i.compressedTexSubImage2D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function mt(){try{i.compressedTexSubImage3D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function it(){try{i.texStorage2D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function H(){try{i.texStorage3D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function yt(){try{i.texImage2D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function gt(){try{i.texImage3D.apply(i,arguments)}catch(C){console.error("THREE.WebGLState:",C)}}function xt(C){ot.equals(C)===!1&&(i.scissor(C.x,C.y,C.z,C.w),ot.copy(C))}function dt(C){ht.equals(C)===!1&&(i.viewport(C.x,C.y,C.z,C.w),ht.copy(C))}function pt(C,at){let V=u.get(at);V===void 0&&(V=new WeakMap,u.set(at,V));let st=V.get(C);st===void 0&&(st=i.getUniformBlockIndex(at,C.name),V.set(C,st))}function Ft(C,at){let st=u.get(at).get(C);h.get(at)!==st&&(i.uniformBlockBinding(at,st,C.__bindingPointIndex),h.set(at,st))}function Qt(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),n===!0&&(i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null)),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),f={},$=null,Z={},d={},g=new WeakMap,x=[],m=null,p=!1,M=null,y=null,b=null,w=null,R=null,A=null,P=null,_=!1,S=null,Y=null,J=null,D=null,z=null,ot.set(0,0,i.canvas.width,i.canvas.height),ht.set(0,0,i.canvas.width,i.canvas.height),o.reset(),l.reset(),c.reset()}return{buffers:{color:o,depth:l,stencil:c},enable:Tt,disable:Mt,bindFramebuffer:$t,drawBuffers:Be,useProgram:Dt,setBlending:bt,setMaterial:Pt,setFlipSided:At,setCullFace:se,setLineWidth:Bt,setPolygonOffset:Ot,setScissorTest:jt,activeTexture:Ee,bindTexture:Re,unbindTexture:T,compressedTexImage2D:v,compressedTexImage3D:F,texImage2D:yt,texImage3D:gt,updateUBOMapping:pt,uniformBlockBinding:Ft,texStorage2D:it,texStorage3D:H,texSubImage2D:et,texSubImage3D:Q,compressedTexSubImage2D:nt,compressedTexSubImage3D:mt,scissor:xt,viewport:dt,reset:Qt}}function ix(i,t,e,n,s,r,a){let o=s.isWebGL2,l=s.maxTextures,c=s.maxCubemapSize,h=s.maxTextureSize,u=s.maxSamples,f=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,d=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),g=new WeakMap,x,m=new WeakMap,p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function M(T,v){return p?new OffscreenCanvas(T,v):gr("canvas")}function y(T,v,F,et){let Q=1;if((T.width>et||T.height>et)&&(Q=et/Math.max(T.width,T.height)),Q<1||v===!0)if(typeof HTMLImageElement<"u"&&T instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&T instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&T instanceof ImageBitmap){let nt=v?po:Math.floor,mt=nt(Q*T.width),it=nt(Q*T.height);x===void 0&&(x=M(mt,it));let H=F?M(mt,it):x;return H.width=mt,H.height=it,H.getContext("2d").drawImage(T,0,0,mt,it),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+T.width+"x"+T.height+") to ("+mt+"x"+it+")."),H}else return"data"in T&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+T.width+"x"+T.height+")."),T;return T}function b(T){return Dc(T.width)&&Dc(T.height)}function w(T){return o?!1:T.wrapS!==on||T.wrapT!==on||T.minFilter!==te&&T.minFilter!==we}function R(T,v){return T.generateMipmaps&&v&&T.minFilter!==te&&T.minFilter!==we}function A(T){i.generateMipmap(T)}function P(T,v,F,et,Q=!1){if(o===!1)return v;if(T!==null){if(i[T]!==void 0)return i[T];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+T+"'")}let nt=v;return v===i.RED&&(F===i.FLOAT&&(nt=i.R32F),F===i.HALF_FLOAT&&(nt=i.R16F),F===i.UNSIGNED_BYTE&&(nt=i.R8)),v===i.RED_INTEGER&&(F===i.UNSIGNED_BYTE&&(nt=i.R8UI),F===i.UNSIGNED_SHORT&&(nt=i.R16UI),F===i.UNSIGNED_INT&&(nt=i.R32UI),F===i.BYTE&&(nt=i.R8I),F===i.SHORT&&(nt=i.R16I),F===i.INT&&(nt=i.R32I)),v===i.RG&&(F===i.FLOAT&&(nt=i.RG32F),F===i.HALF_FLOAT&&(nt=i.RG16F),F===i.UNSIGNED_BYTE&&(nt=i.RG8)),v===i.RGBA&&(F===i.FLOAT&&(nt=i.RGBA32F),F===i.HALF_FLOAT&&(nt=i.RGBA16F),F===i.UNSIGNED_BYTE&&(nt=et===ie&&Q===!1?i.SRGB8_ALPHA8:i.RGBA8),F===i.UNSIGNED_SHORT_4_4_4_4&&(nt=i.RGBA4),F===i.UNSIGNED_SHORT_5_5_5_1&&(nt=i.RGB5_A1)),(nt===i.R16F||nt===i.R32F||nt===i.RG16F||nt===i.RG32F||nt===i.RGBA16F||nt===i.RGBA32F)&&t.get("EXT_color_buffer_float"),nt}function _(T,v,F){return R(T,F)===!0||T.isFramebufferTexture&&T.minFilter!==te&&T.minFilter!==we?Math.log2(Math.max(v.width,v.height))+1:T.mipmaps!==void 0&&T.mipmaps.length>0?T.mipmaps.length:T.isCompressedTexture&&Array.isArray(T.image)?v.mipmaps.length:1}function S(T){return T===te||T===sc||T===ms?i.NEAREST:i.LINEAR}function Y(T){let v=T.target;v.removeEventListener("dispose",Y),D(v),v.isVideoTexture&&g.delete(v)}function J(T){let v=T.target;v.removeEventListener("dispose",J),k(v)}function D(T){let v=n.get(T);if(v.__webglInit===void 0)return;let F=T.source,et=m.get(F);if(et){let Q=et[v.__cacheKey];Q.usedTimes--,Q.usedTimes===0&&z(T),Object.keys(et).length===0&&m.delete(F)}n.remove(T)}function z(T){let v=n.get(T);i.deleteTexture(v.__webglTexture);let F=T.source,et=m.get(F);delete et[v.__cacheKey],a.memory.textures--}function k(T){let v=T.texture,F=n.get(T),et=n.get(v);if(et.__webglTexture!==void 0&&(i.deleteTexture(et.__webglTexture),a.memory.textures--),T.depthTexture&&T.depthTexture.dispose(),T.isWebGLCubeRenderTarget)for(let Q=0;Q<6;Q++){if(Array.isArray(F.__webglFramebuffer[Q]))for(let nt=0;nt<F.__webglFramebuffer[Q].length;nt++)i.deleteFramebuffer(F.__webglFramebuffer[Q][nt]);else i.deleteFramebuffer(F.__webglFramebuffer[Q]);F.__webglDepthbuffer&&i.deleteRenderbuffer(F.__webglDepthbuffer[Q])}else{if(Array.isArray(F.__webglFramebuffer))for(let Q=0;Q<F.__webglFramebuffer.length;Q++)i.deleteFramebuffer(F.__webglFramebuffer[Q]);else i.deleteFramebuffer(F.__webglFramebuffer);if(F.__webglDepthbuffer&&i.deleteRenderbuffer(F.__webglDepthbuffer),F.__webglMultisampledFramebuffer&&i.deleteFramebuffer(F.__webglMultisampledFramebuffer),F.__webglColorRenderbuffer)for(let Q=0;Q<F.__webglColorRenderbuffer.length;Q++)F.__webglColorRenderbuffer[Q]&&i.deleteRenderbuffer(F.__webglColorRenderbuffer[Q]);F.__webglDepthRenderbuffer&&i.deleteRenderbuffer(F.__webglDepthRenderbuffer)}if(T.isWebGLMultipleRenderTargets)for(let Q=0,nt=v.length;Q<nt;Q++){let mt=n.get(v[Q]);mt.__webglTexture&&(i.deleteTexture(mt.__webglTexture),a.memory.textures--),n.remove(v[Q])}n.remove(v),n.remove(T)}let j=0;function B(){j=0}function G(){let T=j;return T>=l&&console.warn("THREE.WebGLTextures: Trying to use "+T+" texture units while this GPU supports only "+l),j+=1,T}function $(T){let v=[];return v.push(T.wrapS),v.push(T.wrapT),v.push(T.wrapR||0),v.push(T.magFilter),v.push(T.minFilter),v.push(T.anisotropy),v.push(T.internalFormat),v.push(T.format),v.push(T.type),v.push(T.generateMipmaps),v.push(T.premultiplyAlpha),v.push(T.flipY),v.push(T.unpackAlignment),v.push(T.colorSpace),v.join()}function Z(T,v){let F=n.get(T);if(T.isVideoTexture&&Ee(T),T.isRenderTargetTexture===!1&&T.version>0&&F.__version!==T.version){let et=T.image;if(et===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(et.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{$t(F,T,v);return}}e.bindTexture(i.TEXTURE_2D,F.__webglTexture,i.TEXTURE0+v)}function I(T,v){let F=n.get(T);if(T.version>0&&F.__version!==T.version){$t(F,T,v);return}e.bindTexture(i.TEXTURE_2D_ARRAY,F.__webglTexture,i.TEXTURE0+v)}function W(T,v){let F=n.get(T);if(T.version>0&&F.__version!==T.version){$t(F,T,v);return}e.bindTexture(i.TEXTURE_3D,F.__webglTexture,i.TEXTURE0+v)}function ot(T,v){let F=n.get(T);if(T.version>0&&F.__version!==T.version){Be(F,T,v);return}e.bindTexture(i.TEXTURE_CUBE_MAP,F.__webglTexture,i.TEXTURE0+v)}let ht={[qn]:i.REPEAT,[on]:i.CLAMP_TO_EDGE,[ys]:i.MIRRORED_REPEAT},ft={[te]:i.NEAREST,[sc]:i.NEAREST_MIPMAP_NEAREST,[ms]:i.NEAREST_MIPMAP_LINEAR,[we]:i.LINEAR,[qf]:i.LINEAR_MIPMAP_NEAREST,[ci]:i.LINEAR_MIPMAP_LINEAR},vt={[ad]:i.NEVER,[dd]:i.ALWAYS,[od]:i.LESS,[cd]:i.LEQUAL,[ld]:i.EQUAL,[fd]:i.GEQUAL,[hd]:i.GREATER,[ud]:i.NOTEQUAL};function Tt(T,v,F){if(F?(i.texParameteri(T,i.TEXTURE_WRAP_S,ht[v.wrapS]),i.texParameteri(T,i.TEXTURE_WRAP_T,ht[v.wrapT]),(T===i.TEXTURE_3D||T===i.TEXTURE_2D_ARRAY)&&i.texParameteri(T,i.TEXTURE_WRAP_R,ht[v.wrapR]),i.texParameteri(T,i.TEXTURE_MAG_FILTER,ft[v.magFilter]),i.texParameteri(T,i.TEXTURE_MIN_FILTER,ft[v.minFilter])):(i.texParameteri(T,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(T,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE),(T===i.TEXTURE_3D||T===i.TEXTURE_2D_ARRAY)&&i.texParameteri(T,i.TEXTURE_WRAP_R,i.CLAMP_TO_EDGE),(v.wrapS!==on||v.wrapT!==on)&&console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.wrapS and Texture.wrapT should be set to THREE.ClampToEdgeWrapping."),i.texParameteri(T,i.TEXTURE_MAG_FILTER,S(v.magFilter)),i.texParameteri(T,i.TEXTURE_MIN_FILTER,S(v.minFilter)),v.minFilter!==te&&v.minFilter!==we&&console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.minFilter should be set to THREE.NearestFilter or THREE.LinearFilter.")),v.compareFunction&&(i.texParameteri(T,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(T,i.TEXTURE_COMPARE_FUNC,vt[v.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){let et=t.get("EXT_texture_filter_anisotropic");if(v.magFilter===te||v.minFilter!==ms&&v.minFilter!==ci||v.type===Bn&&t.has("OES_texture_float_linear")===!1||o===!1&&v.type===_s&&t.has("OES_texture_half_float_linear")===!1)return;(v.anisotropy>1||n.get(v).__currentAnisotropy)&&(i.texParameterf(T,et.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(v.anisotropy,s.getMaxAnisotropy())),n.get(v).__currentAnisotropy=v.anisotropy)}}function Mt(T,v){let F=!1;T.__webglInit===void 0&&(T.__webglInit=!0,v.addEventListener("dispose",Y));let et=v.source,Q=m.get(et);Q===void 0&&(Q={},m.set(et,Q));let nt=$(v);if(nt!==T.__cacheKey){Q[nt]===void 0&&(Q[nt]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,F=!0),Q[nt].usedTimes++;let mt=Q[T.__cacheKey];mt!==void 0&&(Q[T.__cacheKey].usedTimes--,mt.usedTimes===0&&z(v)),T.__cacheKey=nt,T.__webglTexture=Q[nt].texture}return F}function $t(T,v,F){let et=i.TEXTURE_2D;(v.isDataArrayTexture||v.isCompressedArrayTexture)&&(et=i.TEXTURE_2D_ARRAY),v.isData3DTexture&&(et=i.TEXTURE_3D);let Q=Mt(T,v),nt=v.source;e.bindTexture(et,T.__webglTexture,i.TEXTURE0+F);let mt=n.get(nt);if(nt.version!==mt.__version||Q===!0){e.activeTexture(i.TEXTURE0+F),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,v.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,v.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,v.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.NONE);let it=w(v)&&b(v.image)===!1,H=y(v.image,it,!1,h);H=Re(v,H);let yt=b(H)||o,gt=r.convert(v.format,v.colorSpace),xt=r.convert(v.type),dt=P(v.internalFormat,gt,xt,v.colorSpace,v.isVideoTexture);Tt(et,v,yt);let pt,Ft=v.mipmaps,Qt=o&&v.isVideoTexture!==!0,C=mt.__version===void 0||Q===!0,at=_(v,H,yt);if(v.isDepthTexture)dt=i.DEPTH_COMPONENT,o?v.type===Bn?dt=i.DEPTH_COMPONENT32F:v.type===kn?dt=i.DEPTH_COMPONENT24:v.type===ai?dt=i.DEPTH24_STENCIL8:dt=i.DEPTH_COMPONENT16:v.type===Bn&&console.error("WebGLRenderer: Floating point depth texture requires WebGL2."),v.format===oi&&dt===i.DEPTH_COMPONENT&&v.type!==$o&&v.type!==kn&&(console.warn("THREE.WebGLRenderer: Use UnsignedShortType or UnsignedIntType for DepthFormat DepthTexture."),v.type=kn,xt=r.convert(v.type)),v.format===qi&&dt===i.DEPTH_COMPONENT&&(dt=i.DEPTH_STENCIL,v.type!==ai&&(console.warn("THREE.WebGLRenderer: Use UnsignedInt248Type for DepthStencilFormat DepthTexture."),v.type=ai,xt=r.convert(v.type))),C&&(Qt?e.texStorage2D(i.TEXTURE_2D,1,dt,H.width,H.height):e.texImage2D(i.TEXTURE_2D,0,dt,H.width,H.height,0,gt,xt,null));else if(v.isDataTexture)if(Ft.length>0&&yt){Qt&&C&&e.texStorage2D(i.TEXTURE_2D,at,dt,Ft[0].width,Ft[0].height);for(let V=0,st=Ft.length;V<st;V++)pt=Ft[V],Qt?e.texSubImage2D(i.TEXTURE_2D,V,0,0,pt.width,pt.height,gt,xt,pt.data):e.texImage2D(i.TEXTURE_2D,V,dt,pt.width,pt.height,0,gt,xt,pt.data);v.generateMipmaps=!1}else Qt?(C&&e.texStorage2D(i.TEXTURE_2D,at,dt,H.width,H.height),e.texSubImage2D(i.TEXTURE_2D,0,0,0,H.width,H.height,gt,xt,H.data)):e.texImage2D(i.TEXTURE_2D,0,dt,H.width,H.height,0,gt,xt,H.data);else if(v.isCompressedTexture)if(v.isCompressedArrayTexture){Qt&&C&&e.texStorage3D(i.TEXTURE_2D_ARRAY,at,dt,Ft[0].width,Ft[0].height,H.depth);for(let V=0,st=Ft.length;V<st;V++)pt=Ft[V],v.format!==je?gt!==null?Qt?e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,V,0,0,0,pt.width,pt.height,H.depth,gt,pt.data,0,0):e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,V,dt,pt.width,pt.height,H.depth,0,pt.data,0,0):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Qt?e.texSubImage3D(i.TEXTURE_2D_ARRAY,V,0,0,0,pt.width,pt.height,H.depth,gt,xt,pt.data):e.texImage3D(i.TEXTURE_2D_ARRAY,V,dt,pt.width,pt.height,H.depth,0,gt,xt,pt.data)}else{Qt&&C&&e.texStorage2D(i.TEXTURE_2D,at,dt,Ft[0].width,Ft[0].height);for(let V=0,st=Ft.length;V<st;V++)pt=Ft[V],v.format!==je?gt!==null?Qt?e.compressedTexSubImage2D(i.TEXTURE_2D,V,0,0,pt.width,pt.height,gt,pt.data):e.compressedTexImage2D(i.TEXTURE_2D,V,dt,pt.width,pt.height,0,pt.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Qt?e.texSubImage2D(i.TEXTURE_2D,V,0,0,pt.width,pt.height,gt,xt,pt.data):e.texImage2D(i.TEXTURE_2D,V,dt,pt.width,pt.height,0,gt,xt,pt.data)}else if(v.isDataArrayTexture)Qt?(C&&e.texStorage3D(i.TEXTURE_2D_ARRAY,at,dt,H.width,H.height,H.depth),e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,H.width,H.height,H.depth,gt,xt,H.data)):e.texImage3D(i.TEXTURE_2D_ARRAY,0,dt,H.width,H.height,H.depth,0,gt,xt,H.data);else if(v.isData3DTexture)Qt?(C&&e.texStorage3D(i.TEXTURE_3D,at,dt,H.width,H.height,H.depth),e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,H.width,H.height,H.depth,gt,xt,H.data)):e.texImage3D(i.TEXTURE_3D,0,dt,H.width,H.height,H.depth,0,gt,xt,H.data);else if(v.isFramebufferTexture){if(C)if(Qt)e.texStorage2D(i.TEXTURE_2D,at,dt,H.width,H.height);else{let V=H.width,st=H.height;for(let lt=0;lt<at;lt++)e.texImage2D(i.TEXTURE_2D,lt,dt,V,st,0,gt,xt,null),V>>=1,st>>=1}}else if(Ft.length>0&&yt){Qt&&C&&e.texStorage2D(i.TEXTURE_2D,at,dt,Ft[0].width,Ft[0].height);for(let V=0,st=Ft.length;V<st;V++)pt=Ft[V],Qt?e.texSubImage2D(i.TEXTURE_2D,V,0,0,gt,xt,pt):e.texImage2D(i.TEXTURE_2D,V,dt,gt,xt,pt);v.generateMipmaps=!1}else Qt?(C&&e.texStorage2D(i.TEXTURE_2D,at,dt,H.width,H.height),e.texSubImage2D(i.TEXTURE_2D,0,0,0,gt,xt,H)):e.texImage2D(i.TEXTURE_2D,0,dt,gt,xt,H);R(v,yt)&&A(et),mt.__version=nt.version,v.onUpdate&&v.onUpdate(v)}T.__version=v.version}function Be(T,v,F){if(v.image.length!==6)return;let et=Mt(T,v),Q=v.source;e.bindTexture(i.TEXTURE_CUBE_MAP,T.__webglTexture,i.TEXTURE0+F);let nt=n.get(Q);if(Q.version!==nt.__version||et===!0){e.activeTexture(i.TEXTURE0+F),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,v.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,v.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,v.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.NONE);let mt=v.isCompressedTexture||v.image[0].isCompressedTexture,it=v.image[0]&&v.image[0].isDataTexture,H=[];for(let V=0;V<6;V++)!mt&&!it?H[V]=y(v.image[V],!1,!0,c):H[V]=it?v.image[V].image:v.image[V],H[V]=Re(v,H[V]);let yt=H[0],gt=b(yt)||o,xt=r.convert(v.format,v.colorSpace),dt=r.convert(v.type),pt=P(v.internalFormat,xt,dt,v.colorSpace),Ft=o&&v.isVideoTexture!==!0,Qt=nt.__version===void 0||et===!0,C=_(v,yt,gt);Tt(i.TEXTURE_CUBE_MAP,v,gt);let at;if(mt){Ft&&Qt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,C,pt,yt.width,yt.height);for(let V=0;V<6;V++){at=H[V].mipmaps;for(let st=0;st<at.length;st++){let lt=at[st];v.format!==je?xt!==null?Ft?e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st,0,0,lt.width,lt.height,xt,lt.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st,pt,lt.width,lt.height,0,lt.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Ft?e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st,0,0,lt.width,lt.height,xt,dt,lt.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st,pt,lt.width,lt.height,0,xt,dt,lt.data)}}}else{at=v.mipmaps,Ft&&Qt&&(at.length>0&&C++,e.texStorage2D(i.TEXTURE_CUBE_MAP,C,pt,H[0].width,H[0].height));for(let V=0;V<6;V++)if(it){Ft?e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,0,0,0,H[V].width,H[V].height,xt,dt,H[V].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,0,pt,H[V].width,H[V].height,0,xt,dt,H[V].data);for(let st=0;st<at.length;st++){let Gt=at[st].image[V].image;Ft?e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st+1,0,0,Gt.width,Gt.height,xt,dt,Gt.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st+1,pt,Gt.width,Gt.height,0,xt,dt,Gt.data)}}else{Ft?e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,0,0,0,xt,dt,H[V]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,0,pt,xt,dt,H[V]);for(let st=0;st<at.length;st++){let lt=at[st];Ft?e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st+1,0,0,xt,dt,lt.image[V]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+V,st+1,pt,xt,dt,lt.image[V])}}}R(v,gt)&&A(i.TEXTURE_CUBE_MAP),nt.__version=Q.version,v.onUpdate&&v.onUpdate(v)}T.__version=v.version}function Dt(T,v,F,et,Q,nt){let mt=r.convert(F.format,F.colorSpace),it=r.convert(F.type),H=P(F.internalFormat,mt,it,F.colorSpace);if(!n.get(v).__hasExternalTextures){let gt=Math.max(1,v.width>>nt),xt=Math.max(1,v.height>>nt);Q===i.TEXTURE_3D||Q===i.TEXTURE_2D_ARRAY?e.texImage3D(Q,nt,H,gt,xt,v.depth,0,mt,it,null):e.texImage2D(Q,nt,H,gt,xt,0,mt,it,null)}e.bindFramebuffer(i.FRAMEBUFFER,T),jt(v)?f.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,et,Q,n.get(F).__webglTexture,0,Ot(v)):(Q===i.TEXTURE_2D||Q>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&Q<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,et,Q,n.get(F).__webglTexture,nt),e.bindFramebuffer(i.FRAMEBUFFER,null)}function O(T,v,F){if(i.bindRenderbuffer(i.RENDERBUFFER,T),v.depthBuffer&&!v.stencilBuffer){let et=i.DEPTH_COMPONENT16;if(F||jt(v)){let Q=v.depthTexture;Q&&Q.isDepthTexture&&(Q.type===Bn?et=i.DEPTH_COMPONENT32F:Q.type===kn&&(et=i.DEPTH_COMPONENT24));let nt=Ot(v);jt(v)?f.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,nt,et,v.width,v.height):i.renderbufferStorageMultisample(i.RENDERBUFFER,nt,et,v.width,v.height)}else i.renderbufferStorage(i.RENDERBUFFER,et,v.width,v.height);i.framebufferRenderbuffer(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.RENDERBUFFER,T)}else if(v.depthBuffer&&v.stencilBuffer){let et=Ot(v);F&&jt(v)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,et,i.DEPTH24_STENCIL8,v.width,v.height):jt(v)?f.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,et,i.DEPTH24_STENCIL8,v.width,v.height):i.renderbufferStorage(i.RENDERBUFFER,i.DEPTH_STENCIL,v.width,v.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.RENDERBUFFER,T)}else{let et=v.isWebGLMultipleRenderTargets===!0?v.texture:[v.texture];for(let Q=0;Q<et.length;Q++){let nt=et[Q],mt=r.convert(nt.format,nt.colorSpace),it=r.convert(nt.type),H=P(nt.internalFormat,mt,it,nt.colorSpace),yt=Ot(v);F&&jt(v)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,yt,H,v.width,v.height):jt(v)?f.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,yt,H,v.width,v.height):i.renderbufferStorage(i.RENDERBUFFER,H,v.width,v.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Te(T,v){if(v&&v.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(e.bindFramebuffer(i.FRAMEBUFFER,T),!(v.depthTexture&&v.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");(!n.get(v.depthTexture).__webglTexture||v.depthTexture.image.width!==v.width||v.depthTexture.image.height!==v.height)&&(v.depthTexture.image.width=v.width,v.depthTexture.image.height=v.height,v.depthTexture.needsUpdate=!0),Z(v.depthTexture,0);let et=n.get(v.depthTexture).__webglTexture,Q=Ot(v);if(v.depthTexture.format===oi)jt(v)?f.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,et,0,Q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,et,0);else if(v.depthTexture.format===qi)jt(v)?f.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,et,0,Q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,et,0);else throw new Error("Unknown depthTexture format")}function bt(T){let v=n.get(T),F=T.isWebGLCubeRenderTarget===!0;if(T.depthTexture&&!v.__autoAllocateDepthBuffer){if(F)throw new Error("target.depthTexture not supported in Cube render targets");Te(v.__webglFramebuffer,T)}else if(F){v.__webglDepthbuffer=[];for(let et=0;et<6;et++)e.bindFramebuffer(i.FRAMEBUFFER,v.__webglFramebuffer[et]),v.__webglDepthbuffer[et]=i.createRenderbuffer(),O(v.__webglDepthbuffer[et],T,!1)}else e.bindFramebuffer(i.FRAMEBUFFER,v.__webglFramebuffer),v.__webglDepthbuffer=i.createRenderbuffer(),O(v.__webglDepthbuffer,T,!1);e.bindFramebuffer(i.FRAMEBUFFER,null)}function Pt(T,v,F){let et=n.get(T);v!==void 0&&Dt(et.__webglFramebuffer,T,T.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),F!==void 0&&bt(T)}function At(T){let v=T.texture,F=n.get(T),et=n.get(v);T.addEventListener("dispose",J),T.isWebGLMultipleRenderTargets!==!0&&(et.__webglTexture===void 0&&(et.__webglTexture=i.createTexture()),et.__version=v.version,a.memory.textures++);let Q=T.isWebGLCubeRenderTarget===!0,nt=T.isWebGLMultipleRenderTargets===!0,mt=b(T)||o;if(Q){F.__webglFramebuffer=[];for(let it=0;it<6;it++)if(o&&v.mipmaps&&v.mipmaps.length>0){F.__webglFramebuffer[it]=[];for(let H=0;H<v.mipmaps.length;H++)F.__webglFramebuffer[it][H]=i.createFramebuffer()}else F.__webglFramebuffer[it]=i.createFramebuffer()}else{if(o&&v.mipmaps&&v.mipmaps.length>0){F.__webglFramebuffer=[];for(let it=0;it<v.mipmaps.length;it++)F.__webglFramebuffer[it]=i.createFramebuffer()}else F.__webglFramebuffer=i.createFramebuffer();if(nt)if(s.drawBuffers){let it=T.texture;for(let H=0,yt=it.length;H<yt;H++){let gt=n.get(it[H]);gt.__webglTexture===void 0&&(gt.__webglTexture=i.createTexture(),a.memory.textures++)}}else console.warn("THREE.WebGLRenderer: WebGLMultipleRenderTargets can only be used with WebGL2 or WEBGL_draw_buffers extension.");if(o&&T.samples>0&&jt(T)===!1){let it=nt?v:[v];F.__webglMultisampledFramebuffer=i.createFramebuffer(),F.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,F.__webglMultisampledFramebuffer);for(let H=0;H<it.length;H++){let yt=it[H];F.__webglColorRenderbuffer[H]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,F.__webglColorRenderbuffer[H]);let gt=r.convert(yt.format,yt.colorSpace),xt=r.convert(yt.type),dt=P(yt.internalFormat,gt,xt,yt.colorSpace,T.isXRRenderTarget===!0),pt=Ot(T);i.renderbufferStorageMultisample(i.RENDERBUFFER,pt,dt,T.width,T.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+H,i.RENDERBUFFER,F.__webglColorRenderbuffer[H])}i.bindRenderbuffer(i.RENDERBUFFER,null),T.depthBuffer&&(F.__webglDepthRenderbuffer=i.createRenderbuffer(),O(F.__webglDepthRenderbuffer,T,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(Q){e.bindTexture(i.TEXTURE_CUBE_MAP,et.__webglTexture),Tt(i.TEXTURE_CUBE_MAP,v,mt);for(let it=0;it<6;it++)if(o&&v.mipmaps&&v.mipmaps.length>0)for(let H=0;H<v.mipmaps.length;H++)Dt(F.__webglFramebuffer[it][H],T,v,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+it,H);else Dt(F.__webglFramebuffer[it],T,v,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+it,0);R(v,mt)&&A(i.TEXTURE_CUBE_MAP),e.unbindTexture()}else if(nt){let it=T.texture;for(let H=0,yt=it.length;H<yt;H++){let gt=it[H],xt=n.get(gt);e.bindTexture(i.TEXTURE_2D,xt.__webglTexture),Tt(i.TEXTURE_2D,gt,mt),Dt(F.__webglFramebuffer,T,gt,i.COLOR_ATTACHMENT0+H,i.TEXTURE_2D,0),R(gt,mt)&&A(i.TEXTURE_2D)}e.unbindTexture()}else{let it=i.TEXTURE_2D;if((T.isWebGL3DRenderTarget||T.isWebGLArrayRenderTarget)&&(o?it=T.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY:console.error("THREE.WebGLTextures: THREE.Data3DTexture and THREE.DataArrayTexture only supported with WebGL2.")),e.bindTexture(it,et.__webglTexture),Tt(it,v,mt),o&&v.mipmaps&&v.mipmaps.length>0)for(let H=0;H<v.mipmaps.length;H++)Dt(F.__webglFramebuffer[H],T,v,i.COLOR_ATTACHMENT0,it,H);else Dt(F.__webglFramebuffer,T,v,i.COLOR_ATTACHMENT0,it,0);R(v,mt)&&A(it),e.unbindTexture()}T.depthBuffer&&bt(T)}function se(T){let v=b(T)||o,F=T.isWebGLMultipleRenderTargets===!0?T.texture:[T.texture];for(let et=0,Q=F.length;et<Q;et++){let nt=F[et];if(R(nt,v)){let mt=T.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:i.TEXTURE_2D,it=n.get(nt).__webglTexture;e.bindTexture(mt,it),A(mt),e.unbindTexture()}}}function Bt(T){if(o&&T.samples>0&&jt(T)===!1){let v=T.isWebGLMultipleRenderTargets?T.texture:[T.texture],F=T.width,et=T.height,Q=i.COLOR_BUFFER_BIT,nt=[],mt=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,it=n.get(T),H=T.isWebGLMultipleRenderTargets===!0;if(H)for(let yt=0;yt<v.length;yt++)e.bindFramebuffer(i.FRAMEBUFFER,it.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+yt,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,it.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+yt,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,it.__webglMultisampledFramebuffer),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,it.__webglFramebuffer);for(let yt=0;yt<v.length;yt++){nt.push(i.COLOR_ATTACHMENT0+yt),T.depthBuffer&&nt.push(mt);let gt=it.__ignoreDepthValues!==void 0?it.__ignoreDepthValues:!1;if(gt===!1&&(T.depthBuffer&&(Q|=i.DEPTH_BUFFER_BIT),T.stencilBuffer&&(Q|=i.STENCIL_BUFFER_BIT)),H&&i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,it.__webglColorRenderbuffer[yt]),gt===!0&&(i.invalidateFramebuffer(i.READ_FRAMEBUFFER,[mt]),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[mt])),H){let xt=n.get(v[yt]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,xt,0)}i.blitFramebuffer(0,0,F,et,0,0,F,et,Q,i.NEAREST),d&&i.invalidateFramebuffer(i.READ_FRAMEBUFFER,nt)}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),H)for(let yt=0;yt<v.length;yt++){e.bindFramebuffer(i.FRAMEBUFFER,it.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+yt,i.RENDERBUFFER,it.__webglColorRenderbuffer[yt]);let gt=n.get(v[yt]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,it.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+yt,i.TEXTURE_2D,gt,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,it.__webglMultisampledFramebuffer)}}function Ot(T){return Math.min(u,T.samples)}function jt(T){let v=n.get(T);return o&&T.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&v.__useRenderToTexture!==!1}function Ee(T){let v=a.render.frame;g.get(T)!==v&&(g.set(T,v),T.update())}function Re(T,v){let F=T.colorSpace,et=T.format,Q=T.type;return T.isCompressedTexture===!0||T.isVideoTexture===!0||T.format===uo||F!==fn&&F!==en&&(F===ie||F===Lr?o===!1?t.has("EXT_sRGB")===!0&&et===je?(T.format=uo,T.minFilter=we,T.generateMipmaps=!1):v=xr.sRGBToLinear(v):(et!==je||Q!==Wn)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",F)),v}this.allocateTextureUnit=G,this.resetTextureUnits=B,this.setTexture2D=Z,this.setTexture2DArray=I,this.setTexture3D=W,this.setTextureCube=ot,this.rebindTextures=Pt,this.setupRenderTarget=At,this.updateRenderTargetMipmap=se,this.updateMultisampleRenderTarget=Bt,this.setupDepthRenderbuffer=bt,this.setupFrameBufferTexture=Dt,this.useMultisampledRTT=jt}var sx=0,xe=1;function rx(i,t,e){let n=e.isWebGL2;function s(r,a=en){let o,l=a===ie||a===Lr?xe:sx;if(r===Wn)return i.UNSIGNED_BYTE;if(r===bh)return i.UNSIGNED_SHORT_4_4_4_4;if(r===wh)return i.UNSIGNED_SHORT_5_5_5_1;if(r===Yf)return i.BYTE;if(r===$f)return i.SHORT;if(r===$o)return i.UNSIGNED_SHORT;if(r===Mh)return i.INT;if(r===kn)return i.UNSIGNED_INT;if(r===Bn)return i.FLOAT;if(r===_s)return n?i.HALF_FLOAT:(o=t.get("OES_texture_half_float"),o!==null?o.HALF_FLOAT_OES:null);if(r===Zf)return i.ALPHA;if(r===je)return i.RGBA;if(r===Jf)return i.LUMINANCE;if(r===jf)return i.LUMINANCE_ALPHA;if(r===oi)return i.DEPTH_COMPONENT;if(r===qi)return i.DEPTH_STENCIL;if(r===uo)return o=t.get("EXT_sRGB"),o!==null?o.SRGB_ALPHA_EXT:null;if(r===Kf)return i.RED;if(r===Sh)return i.RED_INTEGER;if(r===Qf)return i.RG;if(r===Eh)return i.RG_INTEGER;if(r===Ah)return i.RGBA_INTEGER;if(r===Ia||r===La||r===Ua||r===Da)if(l===xe)if(o=t.get("WEBGL_compressed_texture_s3tc_srgb"),o!==null){if(r===Ia)return o.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(r===La)return o.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(r===Ua)return o.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(r===Da)return o.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(o=t.get("WEBGL_compressed_texture_s3tc"),o!==null){if(r===Ia)return o.COMPRESSED_RGB_S3TC_DXT1_EXT;if(r===La)return o.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(r===Ua)return o.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(r===Da)return o.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(r===rc||r===ac||r===oc||r===lc)if(o=t.get("WEBGL_compressed_texture_pvrtc"),o!==null){if(r===rc)return o.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(r===ac)return o.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(r===oc)return o.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(r===lc)return o.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(r===td)return o=t.get("WEBGL_compressed_texture_etc1"),o!==null?o.COMPRESSED_RGB_ETC1_WEBGL:null;if(r===cc||r===hc)if(o=t.get("WEBGL_compressed_texture_etc"),o!==null){if(r===cc)return l===xe?o.COMPRESSED_SRGB8_ETC2:o.COMPRESSED_RGB8_ETC2;if(r===hc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:o.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(r===uc||r===fc||r===dc||r===pc||r===mc||r===gc||r===xc||r===yc||r===_c||r===vc||r===Mc||r===bc||r===wc||r===Sc)if(o=t.get("WEBGL_compressed_texture_astc"),o!==null){if(r===uc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:o.COMPRESSED_RGBA_ASTC_4x4_KHR;if(r===fc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:o.COMPRESSED_RGBA_ASTC_5x4_KHR;if(r===dc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:o.COMPRESSED_RGBA_ASTC_5x5_KHR;if(r===pc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:o.COMPRESSED_RGBA_ASTC_6x5_KHR;if(r===mc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:o.COMPRESSED_RGBA_ASTC_6x6_KHR;if(r===gc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:o.COMPRESSED_RGBA_ASTC_8x5_KHR;if(r===xc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:o.COMPRESSED_RGBA_ASTC_8x6_KHR;if(r===yc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:o.COMPRESSED_RGBA_ASTC_8x8_KHR;if(r===_c)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:o.COMPRESSED_RGBA_ASTC_10x5_KHR;if(r===vc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:o.COMPRESSED_RGBA_ASTC_10x6_KHR;if(r===Mc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:o.COMPRESSED_RGBA_ASTC_10x8_KHR;if(r===bc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:o.COMPRESSED_RGBA_ASTC_10x10_KHR;if(r===wc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:o.COMPRESSED_RGBA_ASTC_12x10_KHR;if(r===Sc)return l===xe?o.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:o.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(r===Oa||r===Ec||r===Ac)if(o=t.get("EXT_texture_compression_bptc"),o!==null){if(r===Oa)return l===xe?o.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:o.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(r===Ec)return o.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(r===Ac)return o.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(r===ed||r===Tc||r===Rc||r===Cc)if(o=t.get("EXT_texture_compression_rgtc"),o!==null){if(r===Oa)return o.COMPRESSED_RED_RGTC1_EXT;if(r===Tc)return o.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(r===Rc)return o.COMPRESSED_RED_GREEN_RGTC2_EXT;if(r===Cc)return o.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return r===ai?n?i.UNSIGNED_INT_24_8:(o=t.get("WEBGL_depth_texture"),o!==null?o.UNSIGNED_INT_24_8_WEBGL:null):i[r]!==void 0?i[r]:null}return{convert:s}}var Ro=class extends ze{constructor(t=[]){super(),this.isArrayCamera=!0,this.cameras=t}},Zt=class extends Ve{constructor(){super(),this.isGroup=!0,this.type="Group"}},ax={type:"move"},xs=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Zt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Zt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new L,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new L),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Zt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new L,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new L),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let x of t.hand.values()){let m=e.getJointPose(x,n),p=this._getHandJoint(c,x);m!==null&&(p.matrix.fromArray(m.transform.matrix),p.matrix.decompose(p.position,p.rotation,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=m.radius),p.visible=m!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],f=h.position.distanceTo(u.position),d=.02,g=.005;c.inputState.pinching&&f>d+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&f<=d-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(ax)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new Zt;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},Co=class extends Le{constructor(t,e,n,s,r,a,o,l,c,h){if(h=h!==void 0?h:oi,h!==oi&&h!==qi)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");n===void 0&&h===oi&&(n=kn),n===void 0&&h===qi&&(n=ai),super(null,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.image={width:t,height:e},this.magFilter=o!==void 0?o:te,this.minFilter=l!==void 0?l:te,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return this.compareFunction!==null&&(e.compareFunction=this.compareFunction),e}},Po=class extends Yn{constructor(t,e){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,f=null,d=null,g=null,x=e.getContextAttributes(),m=null,p=null,M=[],y=[],b=new ze;b.layers.enable(1),b.viewport=new oe;let w=new ze;w.layers.enable(2),w.viewport=new oe;let R=[b,w],A=new Ro;A.layers.enable(1),A.layers.enable(2);let P=null,_=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(I){let W=M[I];return W===void 0&&(W=new xs,M[I]=W),W.getTargetRaySpace()},this.getControllerGrip=function(I){let W=M[I];return W===void 0&&(W=new xs,M[I]=W),W.getGripSpace()},this.getHand=function(I){let W=M[I];return W===void 0&&(W=new xs,M[I]=W),W.getHandSpace()};function S(I){let W=y.indexOf(I.inputSource);if(W===-1)return;let ot=M[W];ot!==void 0&&(ot.update(I.inputSource,I.frame,c||a),ot.dispatchEvent({type:I.type,data:I.inputSource}))}function Y(){s.removeEventListener("select",S),s.removeEventListener("selectstart",S),s.removeEventListener("selectend",S),s.removeEventListener("squeeze",S),s.removeEventListener("squeezestart",S),s.removeEventListener("squeezeend",S),s.removeEventListener("end",Y),s.removeEventListener("inputsourceschange",J);for(let I=0;I<M.length;I++){let W=y[I];W!==null&&(y[I]=null,M[I].disconnect(W))}P=null,_=null,t.setRenderTarget(m),d=null,f=null,u=null,s=null,p=null,Z.stop(),n.isPresenting=!1,n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(I){r=I,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(I){o=I,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(I){c=I},this.getBaseLayer=function(){return f!==null?f:d},this.getBinding=function(){return u},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(I){if(s=I,s!==null){if(m=t.getRenderTarget(),s.addEventListener("select",S),s.addEventListener("selectstart",S),s.addEventListener("selectend",S),s.addEventListener("squeeze",S),s.addEventListener("squeezestart",S),s.addEventListener("squeezeend",S),s.addEventListener("end",Y),s.addEventListener("inputsourceschange",J),x.xrCompatible!==!0&&await e.makeXRCompatible(),s.renderState.layers===void 0||t.capabilities.isWebGL2===!1){let W={antialias:s.renderState.layers===void 0?x.antialias:!0,alpha:!0,depth:x.depth,stencil:x.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,e,W),s.updateRenderState({baseLayer:d}),p=new Cn(d.framebufferWidth,d.framebufferHeight,{format:je,type:Wn,colorSpace:t.outputColorSpace,stencilBuffer:x.stencil})}else{let W=null,ot=null,ht=null;x.depth&&(ht=x.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,W=x.stencil?qi:oi,ot=x.stencil?ai:kn);let ft={colorFormat:e.RGBA8,depthFormat:ht,scaleFactor:r};u=new XRWebGLBinding(s,e),f=u.createProjectionLayer(ft),s.updateRenderState({layers:[f]}),p=new Cn(f.textureWidth,f.textureHeight,{format:je,type:Wn,depthTexture:new Co(f.textureWidth,f.textureHeight,ot,void 0,void 0,void 0,void 0,void 0,void 0,W),stencilBuffer:x.stencil,colorSpace:t.outputColorSpace,samples:x.antialias?4:0});let vt=t.properties.get(p);vt.__ignoreDepthValues=f.ignoreDepthValues}p.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),Z.setContext(s),Z.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode};function J(I){for(let W=0;W<I.removed.length;W++){let ot=I.removed[W],ht=y.indexOf(ot);ht>=0&&(y[ht]=null,M[ht].disconnect(ot))}for(let W=0;W<I.added.length;W++){let ot=I.added[W],ht=y.indexOf(ot);if(ht===-1){for(let vt=0;vt<M.length;vt++)if(vt>=y.length){y.push(ot),ht=vt;break}else if(y[vt]===null){y[vt]=ot,ht=vt;break}if(ht===-1)break}let ft=M[ht];ft&&ft.connect(ot)}}let D=new L,z=new L;function k(I,W,ot){D.setFromMatrixPosition(W.matrixWorld),z.setFromMatrixPosition(ot.matrixWorld);let ht=D.distanceTo(z),ft=W.projectionMatrix.elements,vt=ot.projectionMatrix.elements,Tt=ft[14]/(ft[10]-1),Mt=ft[14]/(ft[10]+1),$t=(ft[9]+1)/ft[5],Be=(ft[9]-1)/ft[5],Dt=(ft[8]-1)/ft[0],O=(vt[8]+1)/vt[0],Te=Tt*Dt,bt=Tt*O,Pt=ht/(-Dt+O),At=Pt*-Dt;W.matrixWorld.decompose(I.position,I.quaternion,I.scale),I.translateX(At),I.translateZ(Pt),I.matrixWorld.compose(I.position,I.quaternion,I.scale),I.matrixWorldInverse.copy(I.matrixWorld).invert();let se=Tt+Pt,Bt=Mt+Pt,Ot=Te-At,jt=bt+(ht-At),Ee=$t*Mt/Bt*se,Re=Be*Mt/Bt*se;I.projectionMatrix.makePerspective(Ot,jt,Ee,Re,se,Bt),I.projectionMatrixInverse.copy(I.projectionMatrix).invert()}function j(I,W){W===null?I.matrixWorld.copy(I.matrix):I.matrixWorld.multiplyMatrices(W.matrixWorld,I.matrix),I.matrixWorldInverse.copy(I.matrixWorld).invert()}this.updateCamera=function(I){if(s===null)return;A.near=w.near=b.near=I.near,A.far=w.far=b.far=I.far,(P!==A.near||_!==A.far)&&(s.updateRenderState({depthNear:A.near,depthFar:A.far}),P=A.near,_=A.far);let W=I.parent,ot=A.cameras;j(A,W);for(let ht=0;ht<ot.length;ht++)j(ot[ht],W);ot.length===2?k(A,b,w):A.projectionMatrix.copy(b.projectionMatrix),B(I,A,W)};function B(I,W,ot){ot===null?I.matrix.copy(W.matrixWorld):(I.matrix.copy(ot.matrixWorld),I.matrix.invert(),I.matrix.multiply(W.matrixWorld)),I.matrix.decompose(I.position,I.quaternion,I.scale),I.updateMatrixWorld(!0),I.projectionMatrix.copy(W.projectionMatrix),I.projectionMatrixInverse.copy(W.projectionMatrixInverse),I.isPerspectiveCamera&&(I.fov=fo*2*Math.atan(1/I.projectionMatrix.elements[5]),I.zoom=1)}this.getCamera=function(){return A},this.getFoveation=function(){if(!(f===null&&d===null))return l},this.setFoveation=function(I){l=I,f!==null&&(f.fixedFoveation=I),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=I)};let G=null;function $(I,W){if(h=W.getViewerPose(c||a),g=W,h!==null){let ot=h.views;d!==null&&(t.setRenderTargetFramebuffer(p,d.framebuffer),t.setRenderTarget(p));let ht=!1;ot.length!==A.cameras.length&&(A.cameras.length=0,ht=!0);for(let ft=0;ft<ot.length;ft++){let vt=ot[ft],Tt=null;if(d!==null)Tt=d.getViewport(vt);else{let $t=u.getViewSubImage(f,vt);Tt=$t.viewport,ft===0&&(t.setRenderTargetTextures(p,$t.colorTexture,f.ignoreDepthValues?void 0:$t.depthStencilTexture),t.setRenderTarget(p))}let Mt=R[ft];Mt===void 0&&(Mt=new ze,Mt.layers.enable(ft),Mt.viewport=new oe,R[ft]=Mt),Mt.matrix.fromArray(vt.transform.matrix),Mt.matrix.decompose(Mt.position,Mt.quaternion,Mt.scale),Mt.projectionMatrix.fromArray(vt.projectionMatrix),Mt.projectionMatrixInverse.copy(Mt.projectionMatrix).invert(),Mt.viewport.set(Tt.x,Tt.y,Tt.width,Tt.height),ft===0&&(A.matrix.copy(Mt.matrix),A.matrix.decompose(A.position,A.quaternion,A.scale)),ht===!0&&A.cameras.push(Mt)}}for(let ot=0;ot<M.length;ot++){let ht=y[ot],ft=M[ot];ht!==null&&ft!==void 0&&ft.update(ht,W,c||a)}G&&G(I,W),W.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:W}),g=null}let Z=new Uh;Z.setAnimationLoop($),this.setAnimationLoop=function(I){G=I},this.dispose=function(){}}};function ox(i,t){function e(m,p){m.matrixAutoUpdate===!0&&m.updateMatrix(),p.value.copy(m.matrix)}function n(m,p){p.color.getRGB(m.fogColor.value,Lh(i)),p.isFog?(m.fogNear.value=p.near,m.fogFar.value=p.far):p.isFogExp2&&(m.fogDensity.value=p.density)}function s(m,p,M,y,b){p.isMeshBasicMaterial||p.isMeshLambertMaterial?r(m,p):p.isMeshToonMaterial?(r(m,p),u(m,p)):p.isMeshPhongMaterial?(r(m,p),h(m,p)):p.isMeshStandardMaterial?(r(m,p),f(m,p),p.isMeshPhysicalMaterial&&d(m,p,b)):p.isMeshMatcapMaterial?(r(m,p),g(m,p)):p.isMeshDepthMaterial?r(m,p):p.isMeshDistanceMaterial?(r(m,p),x(m,p)):p.isMeshNormalMaterial?r(m,p):p.isLineBasicMaterial?(a(m,p),p.isLineDashedMaterial&&o(m,p)):p.isPointsMaterial?l(m,p,M,y):p.isSpriteMaterial?c(m,p):p.isShadowMaterial?(m.color.value.copy(p.color),m.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(m,p){m.opacity.value=p.opacity,p.color&&m.diffuse.value.copy(p.color),p.emissive&&m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.bumpMap&&(m.bumpMap.value=p.bumpMap,e(p.bumpMap,m.bumpMapTransform),m.bumpScale.value=p.bumpScale,p.side===Ie&&(m.bumpScale.value*=-1)),p.normalMap&&(m.normalMap.value=p.normalMap,e(p.normalMap,m.normalMapTransform),m.normalScale.value.copy(p.normalScale),p.side===Ie&&m.normalScale.value.negate()),p.displacementMap&&(m.displacementMap.value=p.displacementMap,e(p.displacementMap,m.displacementMapTransform),m.displacementScale.value=p.displacementScale,m.displacementBias.value=p.displacementBias),p.emissiveMap&&(m.emissiveMap.value=p.emissiveMap,e(p.emissiveMap,m.emissiveMapTransform)),p.specularMap&&(m.specularMap.value=p.specularMap,e(p.specularMap,m.specularMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest);let M=t.get(p).envMap;if(M&&(m.envMap.value=M,m.flipEnvMap.value=M.isCubeTexture&&M.isRenderTargetTexture===!1?-1:1,m.reflectivity.value=p.reflectivity,m.ior.value=p.ior,m.refractionRatio.value=p.refractionRatio),p.lightMap){m.lightMap.value=p.lightMap;let y=i._useLegacyLights===!0?Math.PI:1;m.lightMapIntensity.value=p.lightMapIntensity*y,e(p.lightMap,m.lightMapTransform)}p.aoMap&&(m.aoMap.value=p.aoMap,m.aoMapIntensity.value=p.aoMapIntensity,e(p.aoMap,m.aoMapTransform))}function a(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform))}function o(m,p){m.dashSize.value=p.dashSize,m.totalSize.value=p.dashSize+p.gapSize,m.scale.value=p.scale}function l(m,p,M,y){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.size.value=p.size*M,m.scale.value=y*.5,p.map&&(m.map.value=p.map,e(p.map,m.uvTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function c(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.rotation.value=p.rotation,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function h(m,p){m.specular.value.copy(p.specular),m.shininess.value=Math.max(p.shininess,1e-4)}function u(m,p){p.gradientMap&&(m.gradientMap.value=p.gradientMap)}function f(m,p){m.metalness.value=p.metalness,p.metalnessMap&&(m.metalnessMap.value=p.metalnessMap,e(p.metalnessMap,m.metalnessMapTransform)),m.roughness.value=p.roughness,p.roughnessMap&&(m.roughnessMap.value=p.roughnessMap,e(p.roughnessMap,m.roughnessMapTransform)),t.get(p).envMap&&(m.envMapIntensity.value=p.envMapIntensity)}function d(m,p,M){m.ior.value=p.ior,p.sheen>0&&(m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),m.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(m.sheenColorMap.value=p.sheenColorMap,e(p.sheenColorMap,m.sheenColorMapTransform)),p.sheenRoughnessMap&&(m.sheenRoughnessMap.value=p.sheenRoughnessMap,e(p.sheenRoughnessMap,m.sheenRoughnessMapTransform))),p.clearcoat>0&&(m.clearcoat.value=p.clearcoat,m.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(m.clearcoatMap.value=p.clearcoatMap,e(p.clearcoatMap,m.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,e(p.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(m.clearcoatNormalMap.value=p.clearcoatNormalMap,e(p.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===Ie&&m.clearcoatNormalScale.value.negate())),p.iridescence>0&&(m.iridescence.value=p.iridescence,m.iridescenceIOR.value=p.iridescenceIOR,m.iridescenceThicknessMinimum.value=p.iridescenceThicknessRange[0],m.iridescenceThicknessMaximum.value=p.iridescenceThicknessRange[1],p.iridescenceMap&&(m.iridescenceMap.value=p.iridescenceMap,e(p.iridescenceMap,m.iridescenceMapTransform)),p.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=p.iridescenceThicknessMap,e(p.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),p.transmission>0&&(m.transmission.value=p.transmission,m.transmissionSamplerMap.value=M.texture,m.transmissionSamplerSize.value.set(M.width,M.height),p.transmissionMap&&(m.transmissionMap.value=p.transmissionMap,e(p.transmissionMap,m.transmissionMapTransform)),m.thickness.value=p.thickness,p.thicknessMap&&(m.thicknessMap.value=p.thicknessMap,e(p.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=p.attenuationDistance,m.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(m.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(m.anisotropyMap.value=p.anisotropyMap,e(p.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=p.specularIntensity,m.specularColor.value.copy(p.specularColor),p.specularColorMap&&(m.specularColorMap.value=p.specularColorMap,e(p.specularColorMap,m.specularColorMapTransform)),p.specularIntensityMap&&(m.specularIntensityMap.value=p.specularIntensityMap,e(p.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,p){p.matcap&&(m.matcap.value=p.matcap)}function x(m,p){let M=t.get(p).light;m.referencePosition.value.setFromMatrixPosition(M.matrixWorld),m.nearDistance.value=M.shadow.camera.near,m.farDistance.value=M.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function lx(i,t,e,n){let s={},r={},a=[],o=e.isWebGL2?i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS):0;function l(M,y){let b=y.program;n.uniformBlockBinding(M,b)}function c(M,y){let b=s[M.id];b===void 0&&(g(M),b=h(M),s[M.id]=b,M.addEventListener("dispose",m));let w=y.program;n.updateUBOMapping(M,w);let R=t.render.frame;r[M.id]!==R&&(f(M),r[M.id]=R)}function h(M){let y=u();M.__bindingPointIndex=y;let b=i.createBuffer(),w=M.__size,R=M.usage;return i.bindBuffer(i.UNIFORM_BUFFER,b),i.bufferData(i.UNIFORM_BUFFER,w,R),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,y,b),b}function u(){for(let M=0;M<o;M++)if(a.indexOf(M)===-1)return a.push(M),M;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function f(M){let y=s[M.id],b=M.uniforms,w=M.__cache;i.bindBuffer(i.UNIFORM_BUFFER,y);for(let R=0,A=b.length;R<A;R++){let P=b[R];if(d(P,R,w)===!0){let _=P.__offset,S=Array.isArray(P.value)?P.value:[P.value],Y=0;for(let J=0;J<S.length;J++){let D=S[J],z=x(D);typeof D=="number"?(P.__data[0]=D,i.bufferSubData(i.UNIFORM_BUFFER,_+Y,P.__data)):D.isMatrix3?(P.__data[0]=D.elements[0],P.__data[1]=D.elements[1],P.__data[2]=D.elements[2],P.__data[3]=D.elements[0],P.__data[4]=D.elements[3],P.__data[5]=D.elements[4],P.__data[6]=D.elements[5],P.__data[7]=D.elements[0],P.__data[8]=D.elements[6],P.__data[9]=D.elements[7],P.__data[10]=D.elements[8],P.__data[11]=D.elements[0]):(D.toArray(P.__data,Y),Y+=z.storage/Float32Array.BYTES_PER_ELEMENT)}i.bufferSubData(i.UNIFORM_BUFFER,_,P.__data)}}i.bindBuffer(i.UNIFORM_BUFFER,null)}function d(M,y,b){let w=M.value;if(b[y]===void 0){if(typeof w=="number")b[y]=w;else{let R=Array.isArray(w)?w:[w],A=[];for(let P=0;P<R.length;P++)A.push(R[P].clone());b[y]=A}return!0}else if(typeof w=="number"){if(b[y]!==w)return b[y]=w,!0}else{let R=Array.isArray(b[y])?b[y]:[b[y]],A=Array.isArray(w)?w:[w];for(let P=0;P<R.length;P++){let _=R[P];if(_.equals(A[P])===!1)return _.copy(A[P]),!0}}return!1}function g(M){let y=M.uniforms,b=0,w=16,R=0;for(let A=0,P=y.length;A<P;A++){let _=y[A],S={boundary:0,storage:0},Y=Array.isArray(_.value)?_.value:[_.value];for(let J=0,D=Y.length;J<D;J++){let z=Y[J],k=x(z);S.boundary+=k.boundary,S.storage+=k.storage}if(_.__data=new Float32Array(S.storage/Float32Array.BYTES_PER_ELEMENT),_.__offset=b,A>0){R=b%w;let J=w-R;R!==0&&J-S.boundary<0&&(b+=w-R,_.__offset=b)}b+=S.storage}return R=b%w,R>0&&(b+=w-R),M.__size=b,M.__cache={},this}function x(M){let y={boundary:0,storage:0};return typeof M=="number"?(y.boundary=4,y.storage=4):M.isVector2?(y.boundary=8,y.storage=8):M.isVector3||M.isColor?(y.boundary=16,y.storage=12):M.isVector4?(y.boundary=16,y.storage=16):M.isMatrix3?(y.boundary=48,y.storage=48):M.isMatrix4?(y.boundary=64,y.storage=64):M.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",M),y}function m(M){let y=M.target;y.removeEventListener("dispose",m);let b=a.indexOf(y.__bindingPointIndex);a.splice(b,1),i.deleteBuffer(s[y.id]),delete s[y.id],delete r[y.id]}function p(){for(let M in s)i.deleteBuffer(s[M]);a=[],s={},r={}}return{bind:l,update:c,dispose:p}}var bs=class{constructor(t={}){let{canvas:e=md(),context:n=null,depth:s=!0,stencil:r=!0,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1}=t;this.isWebGLRenderer=!0;let f;n!==null?f=n.getContextAttributes().alpha:f=a;let d=new Uint32Array(4),g=new Int32Array(4),x=null,m=null,p=[],M=[];this.domElement=e,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.outputColorSpace=ie,this._useLegacyLights=!1,this.toneMapping=Gn,this.toneMappingExposure=1;let y=this,b=!1,w=0,R=0,A=null,P=-1,_=null,S=new oe,Y=new oe,J=null,D=new Ct(0),z=0,k=e.width,j=e.height,B=1,G=null,$=null,Z=new oe(0,0,k,j),I=new oe(0,0,k,j),W=!1,ot=new Ms,ht=!1,ft=!1,vt=null,Tt=new Jt,Mt=new Ht,$t=new L,Be={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};function Dt(){return A===null?B:1}let O=n;function Te(E,U){for(let X=0;X<E.length;X++){let N=E[X],q=e.getContext(N,U);if(q!==null)return q}return null}try{let E={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine","three.js r156"),e.addEventListener("webglcontextlost",at,!1),e.addEventListener("webglcontextrestored",V,!1),e.addEventListener("webglcontextcreationerror",st,!1),O===null){let U=["webgl2","webgl","experimental-webgl"];if(y.isWebGL1Renderer===!0&&U.shift(),O=Te(U,E),O===null)throw Te(U)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}typeof WebGLRenderingContext<"u"&&O instanceof WebGLRenderingContext&&console.warn("THREE.WebGLRenderer: WebGL 1 support was deprecated in r153 and will be removed in r163."),O.getShaderPrecisionFormat===void 0&&(O.getShaderPrecisionFormat=function(){return{rangeMin:1,rangeMax:1,precision:1}})}catch(E){throw console.error("THREE.WebGLRenderer: "+E.message),E}let bt,Pt,At,se,Bt,Ot,jt,Ee,Re,T,v,F,et,Q,nt,mt,it,H,yt,gt,xt,dt,pt,Ft;function Qt(){bt=new Rg(O),Pt=new bg(O,bt,t),bt.init(Pt),dt=new rx(O,bt,Pt),At=new nx(O,bt,Pt),se=new Ig(O),Bt=new W0,Ot=new ix(O,bt,At,Bt,Pt,dt,se),jt=new Sg(y),Ee=new Tg(y),Re=new Vd(O,Pt),pt=new vg(O,bt,Re,Pt),T=new Cg(O,Re,se,pt),v=new Og(O,T,Re,se),yt=new Dg(O,Pt,Ot),mt=new wg(Bt),F=new G0(y,jt,Ee,bt,Pt,pt,mt),et=new ox(y,Bt),Q=new q0,nt=new K0(bt,Pt),H=new _g(y,jt,Ee,At,v,f,l),it=new ex(y,v,Pt),Ft=new lx(O,se,Pt,At),gt=new Mg(O,bt,se,Pt),xt=new Pg(O,bt,se,Pt),se.programs=F.programs,y.capabilities=Pt,y.extensions=bt,y.properties=Bt,y.renderLists=Q,y.shadowMap=it,y.state=At,y.info=se}Qt();let C=new Po(y,O);this.xr=C,this.getContext=function(){return O},this.getContextAttributes=function(){return O.getContextAttributes()},this.forceContextLoss=function(){let E=bt.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=bt.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return B},this.setPixelRatio=function(E){E!==void 0&&(B=E,this.setSize(k,j,!1))},this.getSize=function(E){return E.set(k,j)},this.setSize=function(E,U,X=!0){if(C.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}k=E,j=U,e.width=Math.floor(E*B),e.height=Math.floor(U*B),X===!0&&(e.style.width=E+"px",e.style.height=U+"px"),this.setViewport(0,0,E,U)},this.getDrawingBufferSize=function(E){return E.set(k*B,j*B).floor()},this.setDrawingBufferSize=function(E,U,X){k=E,j=U,B=X,e.width=Math.floor(E*X),e.height=Math.floor(U*X),this.setViewport(0,0,E,U)},this.getCurrentViewport=function(E){return E.copy(S)},this.getViewport=function(E){return E.copy(Z)},this.setViewport=function(E,U,X,N){E.isVector4?Z.set(E.x,E.y,E.z,E.w):Z.set(E,U,X,N),At.viewport(S.copy(Z).multiplyScalar(B).floor())},this.getScissor=function(E){return E.copy(I)},this.setScissor=function(E,U,X,N){E.isVector4?I.set(E.x,E.y,E.z,E.w):I.set(E,U,X,N),At.scissor(Y.copy(I).multiplyScalar(B).floor())},this.getScissorTest=function(){return W},this.setScissorTest=function(E){At.setScissorTest(W=E)},this.setOpaqueSort=function(E){G=E},this.setTransparentSort=function(E){$=E},this.getClearColor=function(E){return E.copy(H.getClearColor())},this.setClearColor=function(){H.setClearColor.apply(H,arguments)},this.getClearAlpha=function(){return H.getClearAlpha()},this.setClearAlpha=function(){H.setClearAlpha.apply(H,arguments)},this.clear=function(E=!0,U=!0,X=!0){let N=0;if(E){let q=!1;if(A!==null){let ut=A.texture.format;q=ut===Ah||ut===Eh||ut===Sh}if(q){let ut=A.texture.type,_t=ut===Wn||ut===kn||ut===$o||ut===ai||ut===bh||ut===wh,St=H.getClearColor(),Et=H.getClearAlpha(),zt=St.r,wt=St.g,It=St.b;_t?(d[0]=zt,d[1]=wt,d[2]=It,d[3]=Et,O.clearBufferuiv(O.COLOR,0,d)):(g[0]=zt,g[1]=wt,g[2]=It,g[3]=Et,O.clearBufferiv(O.COLOR,0,g))}else N|=O.COLOR_BUFFER_BIT}U&&(N|=O.DEPTH_BUFFER_BIT),X&&(N|=O.STENCIL_BUFFER_BIT),O.clear(N)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){e.removeEventListener("webglcontextlost",at,!1),e.removeEventListener("webglcontextrestored",V,!1),e.removeEventListener("webglcontextcreationerror",st,!1),Q.dispose(),nt.dispose(),Bt.dispose(),jt.dispose(),Ee.dispose(),v.dispose(),pt.dispose(),Ft.dispose(),F.dispose(),C.dispose(),C.removeEventListener("sessionstart",ee),C.removeEventListener("sessionend",cn),vt&&(vt.dispose(),vt=null),Ue.stop()};function at(E){E.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),b=!0}function V(){console.log("THREE.WebGLRenderer: Context Restored."),b=!1;let E=se.autoReset,U=it.enabled,X=it.autoUpdate,N=it.needsUpdate,q=it.type;Qt(),se.autoReset=E,it.enabled=U,it.autoUpdate=X,it.needsUpdate=N,it.type=q}function st(E){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function lt(E){let U=E.target;U.removeEventListener("dispose",lt),Gt(U)}function Gt(E){re(E),Bt.remove(E)}function re(E){let U=Bt.get(E).programs;U!==void 0&&(U.forEach(function(X){F.releaseProgram(X)}),E.isShaderMaterial&&F.releaseShaderCache(E))}this.renderBufferDirect=function(E,U,X,N,q,ut){U===null&&(U=Be);let _t=q.isMesh&&q.matrixWorld.determinant()<0,St=xf(E,U,X,N,q);At.setMaterial(N,_t);let Et=X.index,zt=1;if(N.wireframe===!0){if(Et=T.getWireframeAttribute(X),Et===void 0)return;zt=2}let wt=X.drawRange,It=X.attributes.position,ae=wt.start*zt,ce=(wt.start+wt.count)*zt;ut!==null&&(ae=Math.max(ae,ut.start*zt),ce=Math.min(ce,(ut.start+ut.count)*zt)),Et!==null?(ae=Math.max(ae,0),ce=Math.min(ce,Et.count)):It!=null&&(ae=Math.max(ae,0),ce=Math.min(ce,It.count));let Qe=ce-ae;if(Qe<0||Qe===1/0)return;pt.setup(q,N,St,X,Et);let yn,fe=gt;if(Et!==null&&(yn=Re.get(Et),fe=xt,fe.setIndex(yn)),q.isMesh)N.wireframe===!0?(At.setLineWidth(N.wireframeLinewidth*Dt()),fe.setMode(O.LINES)):fe.setMode(O.TRIANGLES);else if(q.isLine){let kt=N.linewidth;kt===void 0&&(kt=1),At.setLineWidth(kt*Dt()),q.isLineSegments?fe.setMode(O.LINES):q.isLineLoop?fe.setMode(O.LINE_LOOP):fe.setMode(O.LINE_STRIP)}else q.isPoints?fe.setMode(O.POINTS):q.isSprite&&fe.setMode(O.TRIANGLES);if(q.isInstancedMesh)fe.renderInstances(ae,Qe,q.count);else if(X.isInstancedBufferGeometry){let kt=X._maxInstanceCount!==void 0?X._maxInstanceCount:1/0,Ta=Math.min(X.instanceCount,kt);fe.renderInstances(ae,Qe,Ta)}else fe.render(ae,Qe)},this.compile=function(E,U){function X(N,q,ut){N.transparent===!0&&N.side===ye&&N.forceSinglePass===!1?(N.side=Ie,N.needsUpdate=!0,Xs(N,q,ut),N.side=un,N.needsUpdate=!0,Xs(N,q,ut),N.side=ye):Xs(N,q,ut)}m=nt.get(E),m.init(),M.push(m),E.traverseVisible(function(N){N.isLight&&N.layers.test(U.layers)&&(m.pushLight(N),N.castShadow&&m.pushShadow(N))}),m.setupLights(y._useLegacyLights),E.traverse(function(N){let q=N.material;if(q)if(Array.isArray(q))for(let ut=0;ut<q.length;ut++){let _t=q[ut];X(_t,E,N)}else X(q,E,N)}),M.pop(),m=null};let ue=null;function Ln(E){ue&&ue(E)}function ee(){Ue.stop()}function cn(){Ue.start()}let Ue=new Uh;Ue.setAnimationLoop(Ln),typeof self<"u"&&Ue.setContext(self),this.setAnimationLoop=function(E){ue=E,C.setAnimationLoop(E),E===null?Ue.stop():Ue.start()},C.addEventListener("sessionstart",ee),C.addEventListener("sessionend",cn),this.render=function(E,U){if(U!==void 0&&U.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(b===!0)return;E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),C.enabled===!0&&C.isPresenting===!0&&(C.cameraAutoUpdate===!0&&C.updateCamera(U),U=C.getCamera()),E.isScene===!0&&E.onBeforeRender(y,E,U,A),m=nt.get(E,M.length),m.init(),M.push(m),Tt.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),ot.setFromProjectionMatrix(Tt),ft=this.localClippingEnabled,ht=mt.init(this.clippingPlanes,ft),x=Q.get(E,p.length),x.init(),p.push(x),ql(E,U,0,y.sortObjects),x.finish(),y.sortObjects===!0&&x.sort(G,$),this.info.render.frame++,ht===!0&&mt.beginShadows();let X=m.state.shadowsArray;if(it.render(X,E,U),ht===!0&&mt.endShadows(),this.info.autoReset===!0&&this.info.reset(),H.render(x,E),m.setupLights(y._useLegacyLights),U.isArrayCamera){let N=U.cameras;for(let q=0,ut=N.length;q<ut;q++){let _t=N[q];Yl(x,E,_t,_t.viewport)}}else Yl(x,E,U);A!==null&&(Ot.updateMultisampleRenderTarget(A),Ot.updateRenderTargetMipmap(A)),E.isScene===!0&&E.onAfterRender(y,E,U),pt.resetDefaultState(),P=-1,_=null,M.pop(),M.length>0?m=M[M.length-1]:m=null,p.pop(),p.length>0?x=p[p.length-1]:x=null};function ql(E,U,X,N){if(E.visible===!1)return;if(E.layers.test(U.layers)){if(E.isGroup)X=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(U);else if(E.isLight)m.pushLight(E),E.castShadow&&m.pushShadow(E);else if(E.isSprite){if(!E.frustumCulled||ot.intersectsSprite(E)){N&&$t.setFromMatrixPosition(E.matrixWorld).applyMatrix4(Tt);let _t=v.update(E),St=E.material;St.visible&&x.push(E,_t,St,X,$t.z,null)}}else if((E.isMesh||E.isLine||E.isPoints)&&(!E.frustumCulled||ot.intersectsObject(E))){let _t=v.update(E),St=E.material;if(N&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),$t.copy(E.boundingSphere.center)):(_t.boundingSphere===null&&_t.computeBoundingSphere(),$t.copy(_t.boundingSphere.center)),$t.applyMatrix4(E.matrixWorld).applyMatrix4(Tt)),Array.isArray(St)){let Et=_t.groups;for(let zt=0,wt=Et.length;zt<wt;zt++){let It=Et[zt],ae=St[It.materialIndex];ae&&ae.visible&&x.push(E,_t,ae,X,$t.z,It)}}else St.visible&&x.push(E,_t,St,X,$t.z,null)}}let ut=E.children;for(let _t=0,St=ut.length;_t<St;_t++)ql(ut[_t],U,X,N)}function Yl(E,U,X,N){let q=E.opaque,ut=E.transmissive,_t=E.transparent;m.setupLightsView(X),ht===!0&&mt.setGlobalState(y.clippingPlanes,X),ut.length>0&&gf(q,ut,U,X),N&&At.viewport(S.copy(N)),q.length>0&&Ws(q,U,X),ut.length>0&&Ws(ut,U,X),_t.length>0&&Ws(_t,U,X),At.buffers.depth.setTest(!0),At.buffers.depth.setMask(!0),At.buffers.color.setMask(!0),At.setPolygonOffset(!1)}function gf(E,U,X,N){let q=Pt.isWebGL2;vt===null&&(vt=new Cn(1,1,{generateMipmaps:!0,type:bt.has("EXT_color_buffer_half_float")?_s:Wn,minFilter:ci,samples:q?4:0})),y.getDrawingBufferSize(Mt),q?vt.setSize(Mt.x,Mt.y):vt.setSize(po(Mt.x),po(Mt.y));let ut=y.getRenderTarget();y.setRenderTarget(vt),y.getClearColor(D),z=y.getClearAlpha(),z<1&&y.setClearColor(16777215,.5),y.clear();let _t=y.toneMapping;y.toneMapping=Gn,Ws(E,X,N),Ot.updateMultisampleRenderTarget(vt),Ot.updateRenderTargetMipmap(vt);let St=!1;for(let Et=0,zt=U.length;Et<zt;Et++){let wt=U[Et],It=wt.object,ae=wt.geometry,ce=wt.material,Qe=wt.group;if(ce.side===ye&&It.layers.test(N.layers)){let yn=ce.side;ce.side=Ie,ce.needsUpdate=!0,$l(It,X,N,ae,ce,Qe),ce.side=yn,ce.needsUpdate=!0,St=!0}}St===!0&&(Ot.updateMultisampleRenderTarget(vt),Ot.updateRenderTargetMipmap(vt)),y.setRenderTarget(ut),y.setClearColor(D,z),y.toneMapping=_t}function Ws(E,U,X){let N=U.isScene===!0?U.overrideMaterial:null;for(let q=0,ut=E.length;q<ut;q++){let _t=E[q],St=_t.object,Et=_t.geometry,zt=N===null?_t.material:N,wt=_t.group;St.layers.test(X.layers)&&$l(St,U,X,Et,zt,wt)}}function $l(E,U,X,N,q,ut){E.onBeforeRender(y,U,X,N,q,ut),E.modelViewMatrix.multiplyMatrices(X.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),q.onBeforeRender(y,U,X,N,E,ut),q.transparent===!0&&q.side===ye&&q.forceSinglePass===!1?(q.side=Ie,q.needsUpdate=!0,y.renderBufferDirect(X,U,N,q,E,ut),q.side=un,q.needsUpdate=!0,y.renderBufferDirect(X,U,N,q,E,ut),q.side=ye):y.renderBufferDirect(X,U,N,q,E,ut),E.onAfterRender(y,U,X,N,q,ut)}function Xs(E,U,X){U.isScene!==!0&&(U=Be);let N=Bt.get(E),q=m.state.lights,ut=m.state.shadowsArray,_t=q.state.version,St=F.getParameters(E,q.state,ut,U,X),Et=F.getProgramCacheKey(St),zt=N.programs;N.environment=E.isMeshStandardMaterial?U.environment:null,N.fog=U.fog,N.envMap=(E.isMeshStandardMaterial?Ee:jt).get(E.envMap||N.environment),zt===void 0&&(E.addEventListener("dispose",lt),zt=new Map,N.programs=zt);let wt=zt.get(Et);if(wt!==void 0){if(N.currentProgram===wt&&N.lightsStateVersion===_t)return Zl(E,St),wt}else St.uniforms=F.getUniforms(E),E.onBuild(X,St,y),E.onBeforeCompile(St,y),wt=F.acquireProgram(St,Et),zt.set(Et,wt),N.uniforms=St.uniforms;let It=N.uniforms;(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(It.clippingPlanes=mt.uniform),Zl(E,St),N.needsLights=_f(E),N.lightsStateVersion=_t,N.needsLights&&(It.ambientLightColor.value=q.state.ambient,It.lightProbe.value=q.state.probe,It.directionalLights.value=q.state.directional,It.directionalLightShadows.value=q.state.directionalShadow,It.spotLights.value=q.state.spot,It.spotLightShadows.value=q.state.spotShadow,It.rectAreaLights.value=q.state.rectArea,It.ltc_1.value=q.state.rectAreaLTC1,It.ltc_2.value=q.state.rectAreaLTC2,It.pointLights.value=q.state.point,It.pointLightShadows.value=q.state.pointShadow,It.hemisphereLights.value=q.state.hemi,It.directionalShadowMap.value=q.state.directionalShadowMap,It.directionalShadowMatrix.value=q.state.directionalShadowMatrix,It.spotShadowMap.value=q.state.spotShadowMap,It.spotLightMatrix.value=q.state.spotLightMatrix,It.spotLightMap.value=q.state.spotLightMap,It.pointShadowMap.value=q.state.pointShadowMap,It.pointShadowMatrix.value=q.state.pointShadowMatrix);let ae=wt.getUniforms(),ce=Gi.seqWithValue(ae.seq,It);return N.currentProgram=wt,N.uniformsList=ce,wt}function Zl(E,U){let X=Bt.get(E);X.outputColorSpace=U.outputColorSpace,X.instancing=U.instancing,X.instancingColor=U.instancingColor,X.skinning=U.skinning,X.morphTargets=U.morphTargets,X.morphNormals=U.morphNormals,X.morphColors=U.morphColors,X.morphTargetsCount=U.morphTargetsCount,X.numClippingPlanes=U.numClippingPlanes,X.numIntersection=U.numClipIntersection,X.vertexAlphas=U.vertexAlphas,X.vertexTangents=U.vertexTangents,X.toneMapping=U.toneMapping}function xf(E,U,X,N,q){U.isScene!==!0&&(U=Be),Ot.resetTextureUnits();let ut=U.fog,_t=N.isMeshStandardMaterial?U.environment:null,St=A===null?y.outputColorSpace:A.isXRRenderTarget===!0?A.texture.colorSpace:fn,Et=(N.isMeshStandardMaterial?Ee:jt).get(N.envMap||_t),zt=N.vertexColors===!0&&!!X.attributes.color&&X.attributes.color.itemSize===4,wt=!!X.attributes.tangent&&(!!N.normalMap||N.anisotropy>0),It=!!X.morphAttributes.position,ae=!!X.morphAttributes.normal,ce=!!X.morphAttributes.color,Qe=Gn;N.toneMapped&&(A===null||A.isXRRenderTarget===!0)&&(Qe=y.toneMapping);let yn=X.morphAttributes.position||X.morphAttributes.normal||X.morphAttributes.color,fe=yn!==void 0?yn.length:0,kt=Bt.get(N),Ta=m.state.lights;if(ht===!0&&(ft===!0||E!==_)){let $e=E===_&&N.id===P;mt.setState(N,E,$e)}let de=!1;N.version===kt.__version?(kt.needsLights&&kt.lightsStateVersion!==Ta.state.version||kt.outputColorSpace!==St||q.isInstancedMesh&&kt.instancing===!1||!q.isInstancedMesh&&kt.instancing===!0||q.isSkinnedMesh&&kt.skinning===!1||!q.isSkinnedMesh&&kt.skinning===!0||q.isInstancedMesh&&kt.instancingColor===!0&&q.instanceColor===null||q.isInstancedMesh&&kt.instancingColor===!1&&q.instanceColor!==null||kt.envMap!==Et||N.fog===!0&&kt.fog!==ut||kt.numClippingPlanes!==void 0&&(kt.numClippingPlanes!==mt.numPlanes||kt.numIntersection!==mt.numIntersection)||kt.vertexAlphas!==zt||kt.vertexTangents!==wt||kt.morphTargets!==It||kt.morphNormals!==ae||kt.morphColors!==ce||kt.toneMapping!==Qe||Pt.isWebGL2===!0&&kt.morphTargetsCount!==fe)&&(de=!0):(de=!0,kt.__version=N.version);let Kn=kt.currentProgram;de===!0&&(Kn=Xs(N,U,q));let Jl=!1,cs=!1,Ra=!1,De=Kn.getUniforms(),Qn=kt.uniforms;if(At.useProgram(Kn.program)&&(Jl=!0,cs=!0,Ra=!0),N.id!==P&&(P=N.id,cs=!0),Jl||_!==E){De.setValue(O,"projectionMatrix",E.projectionMatrix),De.setValue(O,"viewMatrix",E.matrixWorldInverse);let $e=De.map.cameraPosition;$e!==void 0&&$e.setValue(O,$t.setFromMatrixPosition(E.matrixWorld)),Pt.logarithmicDepthBuffer&&De.setValue(O,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(N.isMeshPhongMaterial||N.isMeshToonMaterial||N.isMeshLambertMaterial||N.isMeshBasicMaterial||N.isMeshStandardMaterial||N.isShaderMaterial)&&De.setValue(O,"isOrthographic",E.isOrthographicCamera===!0),_!==E&&(_=E,cs=!0,Ra=!0)}if(q.isSkinnedMesh){De.setOptional(O,q,"bindMatrix"),De.setOptional(O,q,"bindMatrixInverse");let $e=q.skeleton;$e&&(Pt.floatVertexTextures?($e.boneTexture===null&&$e.computeBoneTexture(),De.setValue(O,"boneTexture",$e.boneTexture,Ot),De.setValue(O,"boneTextureSize",$e.boneTextureSize)):console.warn("THREE.WebGLRenderer: SkinnedMesh can only be used with WebGL 2. With WebGL 1 OES_texture_float and vertex textures support is required."))}let Ca=X.morphAttributes;if((Ca.position!==void 0||Ca.normal!==void 0||Ca.color!==void 0&&Pt.isWebGL2===!0)&&yt.update(q,X,Kn),(cs||kt.receiveShadow!==q.receiveShadow)&&(kt.receiveShadow=q.receiveShadow,De.setValue(O,"receiveShadow",q.receiveShadow)),N.isMeshGouraudMaterial&&N.envMap!==null&&(Qn.envMap.value=Et,Qn.flipEnvMap.value=Et.isCubeTexture&&Et.isRenderTargetTexture===!1?-1:1),cs&&(De.setValue(O,"toneMappingExposure",y.toneMappingExposure),kt.needsLights&&yf(Qn,Ra),ut&&N.fog===!0&&et.refreshFogUniforms(Qn,ut),et.refreshMaterialUniforms(Qn,N,B,j,vt),Gi.upload(O,kt.uniformsList,Qn,Ot)),N.isShaderMaterial&&N.uniformsNeedUpdate===!0&&(Gi.upload(O,kt.uniformsList,Qn,Ot),N.uniformsNeedUpdate=!1),N.isSpriteMaterial&&De.setValue(O,"center",q.center),De.setValue(O,"modelViewMatrix",q.modelViewMatrix),De.setValue(O,"normalMatrix",q.normalMatrix),De.setValue(O,"modelMatrix",q.matrixWorld),N.isShaderMaterial||N.isRawShaderMaterial){let $e=N.uniformsGroups;for(let Pa=0,vf=$e.length;Pa<vf;Pa++)if(Pt.isWebGL2){let jl=$e[Pa];Ft.update(jl,Kn),Ft.bind(jl,Kn)}else console.warn("THREE.WebGLRenderer: Uniform Buffer Objects can only be used with WebGL 2.")}return Kn}function yf(E,U){E.ambientLightColor.needsUpdate=U,E.lightProbe.needsUpdate=U,E.directionalLights.needsUpdate=U,E.directionalLightShadows.needsUpdate=U,E.pointLights.needsUpdate=U,E.pointLightShadows.needsUpdate=U,E.spotLights.needsUpdate=U,E.spotLightShadows.needsUpdate=U,E.rectAreaLights.needsUpdate=U,E.hemisphereLights.needsUpdate=U}function _f(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return w},this.getActiveMipmapLevel=function(){return R},this.getRenderTarget=function(){return A},this.setRenderTargetTextures=function(E,U,X){Bt.get(E.texture).__webglTexture=U,Bt.get(E.depthTexture).__webglTexture=X;let N=Bt.get(E);N.__hasExternalTextures=!0,N.__hasExternalTextures&&(N.__autoAllocateDepthBuffer=X===void 0,N.__autoAllocateDepthBuffer||bt.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),N.__useRenderToTexture=!1))},this.setRenderTargetFramebuffer=function(E,U){let X=Bt.get(E);X.__webglFramebuffer=U,X.__useDefaultFramebuffer=U===void 0},this.setRenderTarget=function(E,U=0,X=0){A=E,w=U,R=X;let N=!0,q=null,ut=!1,_t=!1;if(E){let Et=Bt.get(E);Et.__useDefaultFramebuffer!==void 0?(At.bindFramebuffer(O.FRAMEBUFFER,null),N=!1):Et.__webglFramebuffer===void 0?Ot.setupRenderTarget(E):Et.__hasExternalTextures&&Ot.rebindTextures(E,Bt.get(E.texture).__webglTexture,Bt.get(E.depthTexture).__webglTexture);let zt=E.texture;(zt.isData3DTexture||zt.isDataArrayTexture||zt.isCompressedArrayTexture)&&(_t=!0);let wt=Bt.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(wt[U])?q=wt[U][X]:q=wt[U],ut=!0):Pt.isWebGL2&&E.samples>0&&Ot.useMultisampledRTT(E)===!1?q=Bt.get(E).__webglMultisampledFramebuffer:Array.isArray(wt)?q=wt[X]:q=wt,S.copy(E.viewport),Y.copy(E.scissor),J=E.scissorTest}else S.copy(Z).multiplyScalar(B).floor(),Y.copy(I).multiplyScalar(B).floor(),J=W;if(At.bindFramebuffer(O.FRAMEBUFFER,q)&&Pt.drawBuffers&&N&&At.drawBuffers(E,q),At.viewport(S),At.scissor(Y),At.setScissorTest(J),ut){let Et=Bt.get(E.texture);O.framebufferTexture2D(O.FRAMEBUFFER,O.COLOR_ATTACHMENT0,O.TEXTURE_CUBE_MAP_POSITIVE_X+U,Et.__webglTexture,X)}else if(_t){let Et=Bt.get(E.texture),zt=U||0;O.framebufferTextureLayer(O.FRAMEBUFFER,O.COLOR_ATTACHMENT0,Et.__webglTexture,X||0,zt)}P=-1},this.readRenderTargetPixels=function(E,U,X,N,q,ut,_t){if(!(E&&E.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let St=Bt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&_t!==void 0&&(St=St[_t]),St){At.bindFramebuffer(O.FRAMEBUFFER,St);try{let Et=E.texture,zt=Et.format,wt=Et.type;if(zt!==je&&dt.convert(zt)!==O.getParameter(O.IMPLEMENTATION_COLOR_READ_FORMAT)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}let It=wt===_s&&(bt.has("EXT_color_buffer_half_float")||Pt.isWebGL2&&bt.has("EXT_color_buffer_float"));if(wt!==Wn&&dt.convert(wt)!==O.getParameter(O.IMPLEMENTATION_COLOR_READ_TYPE)&&!(wt===Bn&&(Pt.isWebGL2||bt.has("OES_texture_float")||bt.has("WEBGL_color_buffer_float")))&&!It){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=E.width-N&&X>=0&&X<=E.height-q&&O.readPixels(U,X,N,q,dt.convert(zt),dt.convert(wt),ut)}finally{let Et=A!==null?Bt.get(A).__webglFramebuffer:null;At.bindFramebuffer(O.FRAMEBUFFER,Et)}}},this.copyFramebufferToTexture=function(E,U,X=0){let N=Math.pow(2,-X),q=Math.floor(U.image.width*N),ut=Math.floor(U.image.height*N);Ot.setTexture2D(U,0),O.copyTexSubImage2D(O.TEXTURE_2D,X,0,0,E.x,E.y,q,ut),At.unbindTexture()},this.copyTextureToTexture=function(E,U,X,N=0){let q=U.image.width,ut=U.image.height,_t=dt.convert(X.format),St=dt.convert(X.type);Ot.setTexture2D(X,0),O.pixelStorei(O.UNPACK_FLIP_Y_WEBGL,X.flipY),O.pixelStorei(O.UNPACK_PREMULTIPLY_ALPHA_WEBGL,X.premultiplyAlpha),O.pixelStorei(O.UNPACK_ALIGNMENT,X.unpackAlignment),U.isDataTexture?O.texSubImage2D(O.TEXTURE_2D,N,E.x,E.y,q,ut,_t,St,U.image.data):U.isCompressedTexture?O.compressedTexSubImage2D(O.TEXTURE_2D,N,E.x,E.y,U.mipmaps[0].width,U.mipmaps[0].height,_t,U.mipmaps[0].data):O.texSubImage2D(O.TEXTURE_2D,N,E.x,E.y,_t,St,U.image),N===0&&X.generateMipmaps&&O.generateMipmap(O.TEXTURE_2D),At.unbindTexture()},this.copyTextureToTexture3D=function(E,U,X,N,q=0){if(y.isWebGL1Renderer){console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: can only be used with WebGL2.");return}let ut=E.max.x-E.min.x+1,_t=E.max.y-E.min.y+1,St=E.max.z-E.min.z+1,Et=dt.convert(N.format),zt=dt.convert(N.type),wt;if(N.isData3DTexture)Ot.setTexture3D(N,0),wt=O.TEXTURE_3D;else if(N.isDataArrayTexture)Ot.setTexture2DArray(N,0),wt=O.TEXTURE_2D_ARRAY;else{console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: only supports THREE.DataTexture3D and THREE.DataTexture2DArray.");return}O.pixelStorei(O.UNPACK_FLIP_Y_WEBGL,N.flipY),O.pixelStorei(O.UNPACK_PREMULTIPLY_ALPHA_WEBGL,N.premultiplyAlpha),O.pixelStorei(O.UNPACK_ALIGNMENT,N.unpackAlignment);let It=O.getParameter(O.UNPACK_ROW_LENGTH),ae=O.getParameter(O.UNPACK_IMAGE_HEIGHT),ce=O.getParameter(O.UNPACK_SKIP_PIXELS),Qe=O.getParameter(O.UNPACK_SKIP_ROWS),yn=O.getParameter(O.UNPACK_SKIP_IMAGES),fe=X.isCompressedTexture?X.mipmaps[0]:X.image;O.pixelStorei(O.UNPACK_ROW_LENGTH,fe.width),O.pixelStorei(O.UNPACK_IMAGE_HEIGHT,fe.height),O.pixelStorei(O.UNPACK_SKIP_PIXELS,E.min.x),O.pixelStorei(O.UNPACK_SKIP_ROWS,E.min.y),O.pixelStorei(O.UNPACK_SKIP_IMAGES,E.min.z),X.isDataTexture||X.isData3DTexture?O.texSubImage3D(wt,q,U.x,U.y,U.z,ut,_t,St,Et,zt,fe.data):X.isCompressedArrayTexture?(console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: untested support for compressed srcTexture."),O.compressedTexSubImage3D(wt,q,U.x,U.y,U.z,ut,_t,St,Et,fe.data)):O.texSubImage3D(wt,q,U.x,U.y,U.z,ut,_t,St,Et,zt,fe),O.pixelStorei(O.UNPACK_ROW_LENGTH,It),O.pixelStorei(O.UNPACK_IMAGE_HEIGHT,ae),O.pixelStorei(O.UNPACK_SKIP_PIXELS,ce),O.pixelStorei(O.UNPACK_SKIP_ROWS,Qe),O.pixelStorei(O.UNPACK_SKIP_IMAGES,yn),q===0&&N.generateMipmaps&&O.generateMipmap(wt),At.unbindTexture()},this.initTexture=function(E){E.isCubeTexture?Ot.setTextureCube(E,0):E.isData3DTexture?Ot.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?Ot.setTexture2DArray(E,0):Ot.setTexture2D(E,0),At.unbindTexture()},this.resetState=function(){w=0,R=0,A=null,At.reset(),pt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Rn}get physicallyCorrectLights(){return console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."),!this.useLegacyLights}set physicallyCorrectLights(t){console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."),this.useLegacyLights=!t}get outputEncoding(){return console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."),this.outputColorSpace===ie?li:Th}set outputEncoding(t){console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."),this.outputColorSpace=t===li?ie:fn}get useLegacyLights(){return console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."),this._useLegacyLights}set useLegacyLights(t){console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."),this._useLegacyLights=t}},Io=class extends bs{};Io.prototype.isWebGL1Renderer=!0;var Ji=class extends Ve{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(e.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(e.object.backgroundIntensity=this.backgroundIntensity),e}},ji=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=ho,this.updateRange={offset:0,count:-1},this.version=0,this.uuid=Xn()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,n){t*=this.stride,n*=e.stride;for(let s=0,r=this.stride;s<r;s++)this.array[t+s]=e.array[n+s];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Xn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let e=new this.array.constructor(t.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(e,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){return t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Xn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},Oe=new L,Ki=class i{constructor(t,e,n,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=n,this.normalized=s}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,n=this.data.count;e<n;e++)Oe.fromBufferAttribute(this,e),Oe.applyMatrix4(t),this.setXYZ(e,Oe.x,Oe.y,Oe.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Oe.fromBufferAttribute(this,e),Oe.applyNormalMatrix(t),this.setXYZ(e,Oe.x,Oe.y,Oe.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Oe.fromBufferAttribute(this,e),Oe.transformDirection(t),this.setXYZ(e,Oe.x,Oe.y,Oe.z);return this}setX(t,e){return this.normalized&&(e=Kt(e,this.array)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=Kt(e,this.array)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=Kt(e,this.array)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=Kt(e,this.array)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=Tn(e,this.array)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=Tn(e,this.array)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=Tn(e,this.array)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=Tn(e,this.array)),e}setXY(t,e,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this}setXYZ(t,e,n,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array),s=Kt(s,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=Kt(e,this.array),n=Kt(n,this.array),s=Kt(s,this.array),r=Kt(r,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=n,this.data.array[t+2]=s,this.data.array[t+3]=r,this}clone(t){if(t===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return new Se(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new i(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}};var Ar=class extends Le{constructor(t=null,e=1,n=1,s,r,a,o,l,c=te,h=te,u,f){super(null,a,o,l,c,h,s,r,u,f),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Tr=class i extends me{constructor(t=1,e=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new L,f=new L,d=[],g=[],x=[],m=[];for(let p=0;p<=n;p++){let M=[],y=p/n,b=0;p===0&&a===0?b=.5/e:p===n&&l===Math.PI&&(b=-.5/e);for(let w=0;w<=e;w++){let R=w/e;u.x=-t*Math.cos(s+R*r)*Math.sin(a+y*o),u.y=t*Math.cos(a+y*o),u.z=t*Math.sin(s+R*r)*Math.sin(a+y*o),g.push(u.x,u.y,u.z),f.copy(u).normalize(),x.push(f.x,f.y,f.z),m.push(R+b,1-y),M.push(c++)}h.push(M)}for(let p=0;p<n;p++)for(let M=0;M<e;M++){let y=h[p][M+1],b=h[p][M],w=h[p+1][M],R=h[p+1][M+1];(p!==0||a>0)&&d.push(y,b,R),(p!==n-1||l<Math.PI)&&d.push(b,w,R)}this.setIndex(d),this.setAttribute("position",new qt(g,3)),this.setAttribute("normal",new qt(x,3)),this.setAttribute("uv",new qt(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var Lo=class extends ui{constructor(t){super(),this.isMeshStandardMaterial=!0,this.defines={STANDARD:""},this.type="MeshStandardMaterial",this.color=new Ct(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ct(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Rh,this.normalScale=new Ht(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Rr=class extends Lo{constructor(t){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new Ht(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return Fe(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(e){this.ior=(1+.4*e)/(1-.4*e)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new Ct(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Ct(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Ct(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._iridescence=0,this._sheen=0,this._transmission=0,this.setValues(t)}get anisotropy(){return this._anisotropy}set anisotropy(t){this._anisotropy>0!=t>0&&this.version++,this._anisotropy=t}get clearcoat(){return this._clearcoat}set clearcoat(t){this._clearcoat>0!=t>0&&this.version++,this._clearcoat=t}get iridescence(){return this._iridescence}set iridescence(t){this._iridescence>0!=t>0&&this.version++,this._iridescence=t}get sheen(){return this._sheen}set sheen(t){this._sheen>0!=t>0&&this.version++,this._sheen=t}get transmission(){return this._transmission}set transmission(t){this._transmission>0!=t>0&&this.version++,this._transmission=t}copy(t){return super.copy(t),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=t.anisotropy,this.anisotropyRotation=t.anisotropyRotation,this.anisotropyMap=t.anisotropyMap,this.clearcoat=t.clearcoat,this.clearcoatMap=t.clearcoatMap,this.clearcoatRoughness=t.clearcoatRoughness,this.clearcoatRoughnessMap=t.clearcoatRoughnessMap,this.clearcoatNormalMap=t.clearcoatNormalMap,this.clearcoatNormalScale.copy(t.clearcoatNormalScale),this.ior=t.ior,this.iridescence=t.iridescence,this.iridescenceMap=t.iridescenceMap,this.iridescenceIOR=t.iridescenceIOR,this.iridescenceThicknessRange=[...t.iridescenceThicknessRange],this.iridescenceThicknessMap=t.iridescenceThicknessMap,this.sheen=t.sheen,this.sheenColor.copy(t.sheenColor),this.sheenColorMap=t.sheenColorMap,this.sheenRoughness=t.sheenRoughness,this.sheenRoughnessMap=t.sheenRoughnessMap,this.transmission=t.transmission,this.transmissionMap=t.transmissionMap,this.thickness=t.thickness,this.thicknessMap=t.thicknessMap,this.attenuationDistance=t.attenuationDistance,this.attenuationColor.copy(t.attenuationColor),this.specularIntensity=t.specularIntensity,this.specularIntensityMap=t.specularIntensityMap,this.specularColor.copy(t.specularColor),this.specularColorMap=t.specularColorMap,this}};function Fn(i,t,e){return zh(i)?new i.constructor(i.subarray(t,e!==void 0?e:i.length)):i.slice(t,e)}function fr(i,t,e){return!i||!e&&i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function zh(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}var Qi=class{constructor(t,e,n,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,s=e[n],r=e[n-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=n+2;;){if(s===void 0){if(t<r)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=e[++n],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=e[--n-1],t>=r)break t}a=n,n=0;break e}break n}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(s=e[n],r=e[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=n[r+a];return e}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Uo=class extends Qi{constructor(t,e,n,s){super(t,e,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Pc,endingEnd:Pc}}intervalChanged_(t,e,n){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case Ic:r=t,o=2*e-n;break;case Lc:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Ic:a=t,l=2*n-e;break;case Lc:a=1,l=n+s[1]-s[0];break;default:a=t-1,l=e}let c=(n-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,f=this._weightPrev,d=this._weightNext,g=(n-e)/(s-e),x=g*g,m=x*g,p=-f*m+2*f*x-f*g,M=(1+f)*m+(-1.5-2*f)*x+(-.5+f)*g+1,y=(-1-d)*m+(1.5+d)*x+.5*g,b=d*m-d*x;for(let w=0;w!==o;++w)r[w]=p*a[h+w]+M*a[c+w]+y*a[l+w]+b*a[u+w];return r}},Do=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(n-e)/(s-e),u=1-h;for(let f=0;f!==o;++f)r[f]=a[c+f]*u+a[l+f]*h;return r}},Oo=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t){return this.copySampleValue_(t-1)}},ln=class{constructor(t,e,n,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=fr(e,this.TimeBufferType),this.values=fr(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:fr(t.times,Array),values:fr(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(n.interpolation=s)}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Oo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Do(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Uo(this.times,this.values,this.getValueSize(),t)}setInterpolation(t){let e;switch(t){case dr:e=this.InterpolantFactoryMethodDiscrete;break;case pr:e=this.InterpolantFactoryMethodLinear;break;case Na:e=this.InterpolantFactoryMethodSmooth;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return dr;case this.InterpolantFactoryMethodLinear:return pr;case this.InterpolantFactoryMethodSmooth:return Na}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]*=t}return this}trim(t,e){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<t;)++r;for(;a!==-1&&n[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=Fn(n,r,a),this.values=Fn(this.values,r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,s=this.values,r=n.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){console.error("THREE.KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&zh(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=Fn(this.times),e=Fn(this.values),n=this.getValueSize(),s=this.getInterpolation()===Na,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(s)l=!0;else{let u=o*n,f=u-n,d=u+n;for(let g=0;g!==n;++g){let x=e[u+g];if(x!==e[f+g]||x!==e[d+g]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let u=o*n,f=a*n;for(let d=0;d!==n;++d)e[f+d]=e[u+d]}++a}}if(r>0){t[a]=t[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=Fn(t,0,a),this.values=Fn(e,0,a*n)):(this.times=t,this.values=e),this}clone(){let t=Fn(this.times,0),e=Fn(this.values,0),n=this.constructor,s=new n(this.name,t,e);return s.createInterpolant=this.createInterpolant,s}};ln.prototype.TimeBufferType=Float32Array;ln.prototype.ValueBufferType=Float32Array;ln.prototype.DefaultInterpolation=pr;var pi=class extends ln{};pi.prototype.ValueTypeName="bool";pi.prototype.ValueBufferType=Array;pi.prototype.DefaultInterpolation=dr;pi.prototype.InterpolantFactoryMethodLinear=void 0;pi.prototype.InterpolantFactoryMethodSmooth=void 0;var No=class extends ln{};No.prototype.ValueTypeName="color";var Fo=class extends ln{};Fo.prototype.ValueTypeName="number";var zo=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-e)/(s-e),c=t*o;for(let h=c+o;c!==h;c+=4)dn.slerpFlat(r,0,a,c-o,a,c,l);return r}},ws=class extends ln{InterpolantFactoryMethodLinear(t){return new zo(this.times,this.values,this.getValueSize(),t)}};ws.prototype.ValueTypeName="quaternion";ws.prototype.DefaultInterpolation=pr;ws.prototype.InterpolantFactoryMethodSmooth=void 0;var mi=class extends ln{};mi.prototype.ValueTypeName="string";mi.prototype.ValueBufferType=Array;mi.prototype.DefaultInterpolation=dr;mi.prototype.InterpolantFactoryMethodLinear=void 0;mi.prototype.InterpolantFactoryMethodSmooth=void 0;var ko=class extends ln{};ko.prototype.ValueTypeName="vector";var Bo=class{constructor(t,e,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,f=c.length;u<f;u+=2){let d=c[u],g=c[u+1];if(d.global&&(d.lastIndex=0),d.test(h))return g}return null}}},cx=new Bo,Vo=class{constructor(t){this.manager=t!==void 0?t:cx,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(t,e){let n=this;return new Promise(function(s,r){n.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}};Vo.DEFAULT_MATERIAL_NAME="__DEFAULT";var Ho=class extends Ve{constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Ct(t),this.intensity=e}dispose(){}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,this.groundColor!==void 0&&(e.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(e.object.distance=this.distance),this.angle!==void 0&&(e.object.angle=this.angle),this.decay!==void 0&&(e.object.decay=this.decay),this.penumbra!==void 0&&(e.object.penumbra=this.penumbra),this.shadow!==void 0&&(e.object.shadow=this.shadow.toJSON()),e}};var ao=new Jt,gh=new L,xh=new L,Go=class{constructor(t){this.camera=t,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ht(512,512),this.map=null,this.mapPass=null,this.matrix=new Jt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Ms,this._frameExtents=new Ht(1,1),this._viewportCount=1,this._viewports=[new oe(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera,n=this.matrix;gh.setFromMatrixPosition(t.matrixWorld),e.position.copy(gh),xh.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(xh),e.updateMatrixWorld(),ao.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this._frustum.setFromProjectionMatrix(ao),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(ao)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.bias=t.bias,this.radius=t.radius,this.mapSize.copy(t.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return this.bias!==0&&(t.bias=this.bias),this.normalBias!==0&&(t.normalBias=this.normalBias),this.radius!==1&&(t.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(t.mapSize=this.mapSize.toArray()),t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}};var Wo=class extends Go{constructor(){super(new Er(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Cr=class extends Ho{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Ve.DEFAULT_UP),this.updateMatrix(),this.target=new Ve,this.shadow=new Wo}dispose(){this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}};var Jo="\\[\\]\\.:\\/",hx=new RegExp("["+Jo+"]","g"),jo="[^"+Jo+"]",ux="[^"+Jo.replace("\\.","")+"]",fx=/((?:WC+[\/:])*)/.source.replace("WC",jo),dx=/(WCOD+)?/.source.replace("WCOD",ux),px=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",jo),mx=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",jo),gx=new RegExp("^"+fx+dx+px+mx+"$"),xx=["material","materials","bones","map"],Xo=class{constructor(t,e,n){let s=n||ne.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},ne=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(hx,"")}static parseTrackName(t){let e=gx.exec(t);if(e===null)throw new Error("PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);xx.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=n(o.children);if(l)return l}return null},s=n(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)t[e++]=n[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.needsUpdate!==void 0?o=this.Versioning.NeedsUpdate:t.matrixWorldNeedsUpdate!==void 0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ne.Composite=Xo;ne.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};ne.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};ne.prototype.GetterByBindingType=[ne.prototype._getValue_direct,ne.prototype._getValue_array,ne.prototype._getValue_arrayElement,ne.prototype._getValue_toArray];ne.prototype.SetterByBindingTypeAndVersioning=[[ne.prototype._setValue_direct,ne.prototype._setValue_direct_setNeedsUpdate,ne.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ne.prototype._setValue_array,ne.prototype._setValue_array_setNeedsUpdate,ne.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ne.prototype._setValue_arrayElement,ne.prototype._setValue_arrayElement_setNeedsUpdate,ne.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ne.prototype._setValue_fromArray,ne.prototype._setValue_fromArray_setNeedsUpdate,ne.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var By=new Float32Array(1);typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"156"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="156");function kh(i,t,e,n,s){let r=i.getImageData(t,e,n,s);for(let a=0;a<n;a++)for(let o=0;o<s;o++){let l=(a+o*n)*4;if(r.data[l+3]!==255)return!0}return!1}function Vh(i){return i/64}function Bh(i,t,e){if(e){if(kh(i,0,0,t,t))return}else if(kh(i,0,0,t,t/2))return;let n=Vh(t),s=(r,a,o,l)=>i.clearRect(r*n,a*n,o*n,l*n);s(40,0,8,8),s(48,0,8,8),s(32,8,8,8),s(40,8,8,8),s(48,8,8,8),s(56,8,8,8),e&&(s(4,32,4,4),s(8,32,4,4),s(0,36,4,12),s(4,36,4,12),s(8,36,4,12),s(12,36,4,12),s(20,32,8,4),s(28,32,8,4),s(16,36,4,12),s(20,36,8,12),s(28,36,4,12),s(32,36,8,12),s(44,32,4,4),s(48,32,4,4),s(40,36,4,12),s(44,36,4,12),s(48,36,4,12),s(52,36,12,12),s(4,48,4,4),s(8,48,4,4),s(0,52,4,12),s(4,52,4,12),s(8,52,4,12),s(12,52,4,12),s(52,48,4,4),s(56,48,4,4),s(48,52,4,12),s(52,52,4,12),s(56,52,4,12),s(60,52,4,12))}function yx(i,t){i.save(),i.scale(-1,1);let e=Vh(t),n=(s,r,a,o,l,c)=>i.drawImage(i.canvas,s*e,r*e,a*e,o*e,-l*e,c*e,-a*e,o*e);n(4,16,4,4,20,48),n(8,16,4,4,24,48),n(0,20,4,12,24,52),n(4,20,4,12,20,52),n(8,20,4,12,16,52),n(12,20,4,12,28,52),n(44,16,4,4,36,48),n(48,16,4,4,40,48),n(40,20,4,12,40,52),n(44,20,4,12,36,52),n(48,20,4,12,32,52),n(52,20,4,12,44,52),i.restore()}function Hh(i,t){let e=!1;if(t.width!==t.height)if(t.width===2*t.height)e=!0;else throw new Error(`Bad skin size: ${t.width}x${t.height}`);let n=i.getContext("2d",{willReadFrequently:!0});if(e){let s=t.width;i.width=s,i.height=s,n.clearRect(0,0,s,s),n.drawImage(t,0,0,s,s/2),yx(n,s),Bh(n,i.width,!1)}else i.width=t.width,i.height=t.height,n.clearRect(0,0,t.width,t.height),n.drawImage(t,0,0,i.width,i.height),Bh(n,i.width,!0)}function _x(i){if(i.width===2*i.height)return i.width/64;if(i.width*17===i.height*22)return i.width/22;if(i.width*11===i.height*23)return i.width/46;throw new Error(`Bad cape size: ${i.width}x${i.height}`)}function Gh(i,t){let e=_x(t);i.width=64*e,i.height=32*e;let n=i.getContext("2d",{willReadFrequently:!0});n.clearRect(0,0,i.width,i.height),n.drawImage(t,0,0,t.width,t.height)}var vx=["north","south","east","west","up","down"];function Ss(i,t,e,n=[0,0,0]){let s=e*Math.PI/180,r=Math.cos(s),a=Math.sin(s),o=i[0]-n[0],l=i[1]-n[1],c=i[2]-n[2];return t==="x"?[l,c]=[l*r-c*a,l*a+c*r]:t==="y"?[o,c]=[o*r+c*a,-o*a+c*r]:[o,l]=[o*r-l*a,o*a+l*r],[o+n[0],l+n[1],c+n[2]]}function Mx(i,t){if(!t)return i;if(t.x||t.y||t.z)return["x","y","z"].reduce((e,n)=>t[n]?Ss(e,n,t[n],t.origin):e,i);if(!t.angle)return i;if(t.rescale){let e=1/Math.cos(t.angle*Math.PI/180);i=i.map((n,s)=>"xyz"[s]===t.axis?n:(n-t.origin[s])*e+t.origin[s])}return Ss(i,t.axis,t.angle,t.origin)}function bx(i,[t,e,n],[s,r,a]){switch(i){case"down":return[[t,e,a],[t,e,n],[s,e,n],[s,e,a]];case"up":return[[t,r,n],[t,r,a],[s,r,a],[s,r,n]];case"north":return[[s,r,n],[s,e,n],[t,e,n],[t,r,n]];case"south":return[[t,r,a],[t,e,a],[s,e,a],[s,r,a]];case"west":return[[t,r,n],[t,e,n],[t,e,a],[t,r,a]];default:return[[s,r,a],[s,e,a],[s,e,n],[s,r,n]]}}function wx(i,t,e){switch(i){case"down":return[t[0],16-e[2],e[0],16-t[2]];case"up":return[t[0],t[2],e[0],e[2]];case"north":return[16-e[0],16-e[1],16-t[0],16-t[1]];case"south":return[t[0],16-e[1],e[0],16-t[1]];case"west":return[t[2],16-e[1],e[2],16-t[1]];default:return[16-e[2],16-e[1],16-t[2],16-t[1]]}}function Sx(i,t,e){let n=(e+t/90)%4;return[n===2||n===3?i[2]:i[0],n===1||n===2?i[3]:i[1]]}function Ko({display:i,place:{offset:t}}){return e=>{let n=[(e[0]/16-.5)*i.scale[0],(e[1]/16-.5)*i.scale[1],(e[2]/16-.5)*i.scale[2]];return n=Ss(n,"z",i.rotation[2]),n=Ss(n,"y",i.rotation[1]),n=Ss(n,"x",i.rotation[0]),n=[n[0]+i.translation[0]/16,n[1]+i.translation[1]/16,n[2]+i.translation[2]/16],[-n[0]*10+t[0],n[1]*10+t[1],-n[2]*10+t[2]]}}function Xh(i){let t=Ko(i),e=new Map;for(let n of i.elements){let s=n.motion?.length?n.motion:null;for(let r of vx){let a=n.faces[r];if(!a)continue;let o=a.uv?.length===4?a.uv:wx(r,n.from,n.to),l={pos:[],uv:[]};bx(r,n.from,n.to).forEach((h,u)=>{let f=Mx(h,n.rotation);l.pos.push(s?f:t(f));let[d,g]=Sx(o,a.rotation||0,u);l.uv.push([d/16,g/16])});let c=a.texture+(s?JSON.stringify(s):"");e.has(c)||e.set(c,{texture:a.texture,motion:s,quads:[]}),e.get(c).quads.push(l)}}return[...e.values()]}function qh(i,t,e){let n=e?.run||0;return i.by==="run"?n:i.by==="look"?e?.look||0:i.by==="walk"?Math.sin((e?.walk||0)*(i.speed||0)+(i.phase||0))*n:i.by==="rest"?Wh(i,t)*(1-n):Wh(i,t)}function Wh(i,t){if(!i.keys)return i.spin&&!i.speed?1:Math.sin(t*(i.speed||0)+(i.phase||0));let e=((t+(i.phase||0))%i.every+i.every)%i.every,n=i.keys.findIndex(o=>o[0]>e),s=n<0?[i.every+i.keys[0][0],i.keys[0][1]]:i.keys[n],r=n<0?i.keys.at(-1):i.keys[n-1]||[i.keys.at(-1)[0]-i.every,i.keys.at(-1)[1]],a=(e-r[0])/(s[0]-r[0]||1);return r[1]+(s[1]-r[1])*a*a*(3-2*a)}var Zh=`
float shade(vec3 n) {
  return min(1., .4 + .6 * (max(0., dot(n, normalize(vec3(.2, 1., -.7)))) + max(0., dot(n, normalize(vec3(-.2, 1., .7))))));
}`,Jn=`
#if __VERSION__ >= 300
#define edge centroid varying
#else
#define edge varying
#endif
`;function Zn(i,{glowing:t=!1,blend:e=!0,twoSided:n=!0,cut:s=.1,depthWrite:r=!0}={}){return new le({uniforms:{map:{value:i},light:{value:1},hurt:{value:0},tint:{value:new Ct(1,1,1)},alpha:{value:1},cut:{value:s},frame:{value:new oe(0,0,1,1)}},vertexShader:`${Jn}${Zh}
edge vec2 vUv; varying float vShade;
uniform vec4 frame;
void main() {
  vUv = frame.xy + uv * frame.zw;
  vShade = ${t?"1.":"shade(normalize(mat3(modelMatrix) * normal))"};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`,fragmentShader:`${Jn}
uniform sampler2D map; uniform float light, hurt, alpha, cut; uniform vec3 tint;
edge vec2 vUv; varying float vShade;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < cut) discard;
  c.rgb = mix(c.rgb * tint * vShade * light, vec3(1., 0., 0.), hurt * .3);
  gl_FragColor = vec4(c.rgb, c.a * alpha);
}`,transparent:e,side:n?ye:un,depthWrite:r,blending:Hn})}function Ex([i,t,e,n,s,r,a,o,l,c,h,u]){let f=[a,o+h,h,c],d=[a+h+l,o+h,h,c];return[[[i,s,r],[i,t,r],[n,t,r],[n,s,r],[a+h,o+h,l,c],[0,0,1]],[[i,s,e],[i,t,e],[i,t,r],[i,s,r],u?d:f,[-1,0,0]],[[n,s,r],[n,t,r],[n,t,e],[n,s,e],u?f:d,[1,0,0]],[[n,s,e],[n,t,e],[i,t,e],[i,s,e],[a+2*h+l,o+h,l,c],[0,0,-1]],[[i,s,e],[i,s,r],[n,s,r],[n,s,e],[a+h,o,l,h],[0,1,0]],[[i,t,e],[i,t,r],[n,t,r],[n,t,e],[a+h+l,o,l,h],[0,-1,0]]].map(([g,x,m,p,[M,y,b,w],R])=>{let A=u?M+b:M,P=u?M:M+b,_={p:[g,x,m,p],t:[[A,y],[A,y+w],[P,y+w],[P,y]],n:R,size:b*w};return R[1]<0&&(_.p=[g,p,m,x],_.t=[_.t[0],_.t[3],_.t[2],_.t[1]]),_}).filter(g=>g.size>0)}function Es(i,[t,e],n=[0,0,0]){let s=[],r=[],a=[],o=[];for(let c of i)for(let h of Ex(c)){let u=s.length/3;h.p.forEach((f,d)=>{s.push(f[0]-n[0],f[1]-n[1],f[2]-n[2]),r.push(h.t[d][0]/t,h.t[d][1]/e),a.push(...h.n)}),o.push(u,u+1,u+2,u,u+2,u+3)}let l=new me;return l.setAttribute("position",new qt(s,3)),l.setAttribute("uv",new qt(r,2)),l.setAttribute("normal",new qt(a,3)),l.setIndex(o),l}var tl=([i,t,e,n,s,r],a,o,l,c)=>[i-a,t-a,e-a,n+a,s+a,r+a,o,l,...c],Hr={head:[0,0,0],body:[0,0,0],rightArm:[-5,2,0],leftArm:[5,2,0],rightLeg:[-1.9,12,0],leftLeg:[1.9,12,0]},yi=Object.keys(Hr);function Jh(i){let t=i?3:4,e=i?[-2,-10,-2,1,2,2]:[-3,-10,-2,1,2,2],n=i?[-1,-10,-2,2,2,2]:[-1,-10,-2,3,2,2],s=[-2,-12,-2,2,0,2];return{head:[[-4,0,-4,4,8,4],[8,8,8],[0,0],[32,0],.5],body:[[-4,-12,-2,4,0,2],[8,12,4],[16,16],[16,32],.25],rightArm:[e,[t,12,4],[40,16],[40,32],.25],leftArm:[n,[t,12,4],[32,48],[48,48],.25],rightLeg:[s,[4,12,4],[0,16],[0,32],.25],leftLeg:[s,[4,12,4],[16,48],[0,48],.25]}}var xi={neck:18,head:1.6,long:.8,leg:.7},ns=new Map;function Yh(i,t){let e=`${i}|${t}`;if(!ns.has(e)){let[n,s,r,a,o]=Jh(i)[t];ns.set(e,Es([tl(n,0,...r,s),tl(n,o,...a,s)],[64,64]))}return ns.get(e)}var is=(i,t)=>(ns.has(i)||ns.set(i,t()),ns.get(i)),As=class{constructor(t){this.kit=t,this.root=new Zt,this.skin=Zn(null),this.hatSkin=Zn(null),this.capeSkin=Zn(null,{twoSided:!1}),this.elytraSkin=Zn(null),this.materials=[this.skin,this.hatSkin,this.capeSkin,this.elytraSkin];for(let a of yi){let o=this[a]=new Zt;o.rotation.order="ZYX",o.mesh=new Vt(Yh(!1,a),this.skin),o.add(o.mesh),this.root.add(o)}let[e,n,,s,r]=Jh(!1).head;this.hat=new Vt(is("hat",()=>Es([tl(e,r,...s,n)],[64,64])),this.hatSkin),this.hat.scale.setScalar(1.08),this.head.add(this.hat),this.cape=new Zt,this.cape.rotation.order="XZY",this.cape.position.set(0,0,-2),this.cape.add(new Vt(is("cape",()=>Es([[-5,-16,0,5,0,1,0,0,10,16,1]],[64,32])),this.capeSkin)),this.body.add(this.cape),this.wings=[1,-1].map(a=>{let o=new Zt;o.rotation.order="ZYX",o.position.set(5*a,0,-2);let l=a>0?[-11,-21,-3,1,1,1,22,0,10,20,2,!1]:[-1,-21,-3,11,1,1,22,0,10,20,2,!0];return o.add(new Vt(is(`elytra${a}`,()=>Es([l],[64,32])),this.elytraSkin)),this.body.add(o),o}),this.items={head:null,face:null,body:null},this.hands=new Map,this.fans=new Map}hold(t,e=null){let n=t&&e&&Rs[t],s=n?`${$h(e)}/${t}`:t;this.inHand=t?this.kept(this.hands,s,n&&e.model,this.rightArm,()=>n?Rx(this.kit,t,e):Ix(this.kit,t)):null;for(let[r,a]of this.hands)a.visible=r===s;n&&this.inHand.grow(e.size||1)}fan(t,e="",n=0){let s=t?$h(t):"";this.behind=t?this.kept(this.fans,s,t.model,this.body,()=>Px(this.kit,t)):null;for(let[r,a]of this.fans)a.visible=r===s;this.behind?.open(e,n)}kept(t,e,n,s,r){let a=t.get(e);if(a&&(!n||a.model===n))return a;a?.removeFromParent();let o=r();return o.model=n,t.set(e,o),s.add(o),o}wear({skin:t,slim:e,hat:n,cape:s,elytra:r,elytraSkin:a,headItem:o,faceItem:l,backItem:c,clock:h=0}){this.skin.uniforms.map.value=t;for(let d of["rightArm","leftArm"])this[d].mesh.geometry=Yh(!!e,d);this.hat.visible=!!n,this.hatSkin.uniforms.map.value=n||null,this.cape.visible=!!s&&!r,this.capeSkin.uniforms.map.value=s||null;let{frames:u,ticks:f}=s?.userData.film||{frames:1,ticks:1};this.capeSkin.uniforms.frame.value.set(0,Math.floor(h/f)%u/u,1,1/u);for(let d of this.wings)d.visible=!!r;this.elytraSkin.uniforms.map.value=a||null,this.hang("head",o),this.hang("face",l),this.hang("body",r?null:c)}hang(t,e){this.items[t]!==e&&(this.items[t]?.root.removeFromParent(),this.items[t]=e||null,e&&(t==="body"?this.body:this.head).add(e.root))}light(t,e){for(let n of this.materials)n.uniforms.light.value=t,n.uniforms.hurt.value=e?1:0;for(let n of Object.values(this.items))n?.light(t,e);for(let{item:n}of[...this.hands.values(),...this.behind?.tools||[]])n?.light(t,e)}set(t){let{neck:e,long:n}=this.little?xi:{neck:24,long:1};for(let s of yi){let r=t[s],a=this[s];a.position.set(r.px,e-r.py*n,-r.pz),a.rotation.set(r.x,-r.y,-r.z)}}shrink(){this.little=!0,this.head.scale.setScalar(xi.head);for(let t of["body","rightArm","leftArm"])this[t].scale.y=xi.long;for(let t of["rightLeg","leftLeg"])this[t].scale.y=xi.leg;return this}},Pn=class i{constructor(t,e=null){if(this.root=new Zt,this.made=[t,e],e){let n=e([0,0,0]),s=[[1,0,0],[0,1,0],[0,0,1]].map(r=>e(r).map((a,o)=>a-n[o]));this.place=new Jt().set(s[0][0],s[1][0],s[2][0],n[0],s[0][1],s[1][1],s[2][1],n[1],s[0][2],s[1][2],s[2][2],n[2],0,0,0,1)}this.parts=t.map(({map:n,frames:s,ticks:r,blend:a,glow:o,tint:l,motion:c,quads:h})=>{let u=[],f=[],d=[],g=[];for(let M of h){let y=u.length/3,[b,w,R]=M.pos,A=[(w[1]-b[1])*(R[2]-w[2])-(w[2]-b[2])*(R[1]-w[1]),(w[2]-b[2])*(R[0]-w[0])-(w[0]-b[0])*(R[2]-w[2]),(w[0]-b[0])*(R[1]-w[1])-(w[1]-b[1])*(R[0]-w[0])],P=Math.hypot(...A)||1;M.pos.forEach((_,S)=>{u.push(..._),f.push(...M.uv[S]),d.push(A[0]/P,A[1]/P,A[2]/P)}),g.push(y,y+1,y+2,y,y+2,y+3)}let x=new me;x.setAttribute("position",new qt(u,3)),x.setAttribute("uv",new qt(f,2)),x.setAttribute("normal",new qt(d,3)),x.setIndex(g);let m=Zn(n,{glowing:o,blend:a,cut:a?.02:.5,depthWrite:!a}),p=new Vt(x,m);return p.matrixAutoUpdate=!c,p.frustumCulled=!c,this.root.add(p),{material:m,frames:s,ticks:r,glow:o,tint:l,motion:c,mesh:p}}),this.reach={top:8,bottom:-24,radius:8};for(let n of t)for(let s of n.quads)for(let r of s.pos){let[a,o,l]=n.motion?e(r):r;this.reach.top=Math.max(this.reach.top,o),this.reach.bottom=Math.min(this.reach.bottom,o),this.reach.radius=Math.max(this.reach.radius,Math.hypot(a,l))}}tint(t,e){for(let{material:n,tint:s}of this.parts)s===t&&n.uniforms.tint.value.setRGB((e>>16&255)/255,(e>>8&255)/255,(e&255)/255)}get twin(){return this.second||=new i(...this.made)}tick(t,e){for(let{material:n,frames:s,ticks:r,motion:a,mesh:o}of this.parts)if(s>1&&n.uniforms.frame.value.set(0,Math.floor(t/r)%s/s,1,1/s),!!a){o.matrix.copy(this.place);for(let l=a.length-1;l>=0;l--)o.matrix.multiply(Tx(a[l],t,e));o.matrixWorldNeedsUpdate=!0}}light(t,e){for(let{material:n,glow:s}of this.parts)n.uniforms.light.value=s?1:t,n.uniforms.hurt.value=e?1:0}},Dr=new Jt,Qo=new Jt,Ax=new L;function Tx(i,t,e){let n=qh(i,t,e),[s,r,a]=i.origin,o=i.shift||[0,0,0],l=i.grow;return Dr.makeTranslation(s+o[0]*n,r+o[1]*n,a+o[2]*n),i.axis&&Dr.multiply(Qo.makeRotationAxis(Ax.set(...i.axis).normalize(),Wt((i.angle||0)*n+(i.spin||0)*(i.by==="walk"?e?.walk||0:t)))),l&&Dr.multiply(Qo.makeScale(1+l[0]*n,1+l[1]*n,1+l[2]*n)),Dr.multiply(Qo.makeTranslation(-s,-r,-a))}function Ts(i,t,e=""){return new Pn(Xh(t).filter(n=>t.textures[n.texture]).map(({texture:n,motion:s,quads:r})=>{let a=t.textures[n];return{map:a.map||i.plumage(`data:image/png;base64,${a.png}`,e&&!a.tint&&`#${e}`),frames:Math.max(1,a.frames||1),ticks:Math.max(1,a.frametime||1),blend:!!a.blend,glow:!!a.glow,tint:a.tint,motion:s,quads:r}}),Ko(t))}var Or={tool:{turn:[0,-90,55],move:[0,4,.5],size:.85},bow:{turn:[-80,260,-40],move:[-1,-2,2.5],size:.9},mace:{turn:[0,-90,55],move:[0,4,1],size:1}},Rs={sword:5239008,pickaxe:16767037,axe:16053492,shovel:14711635,hoe:12159566,mace:9413592};function jh(i,{turn:t,move:e,size:n}){let s=new Jt;return i.matrixAutoUpdate=!1,i.matrix.makeScale(1,-1,-1).multiply(s.makeRotationX(-Math.PI/2)).multiply(s.makeRotationY(Math.PI)).multiply(s.makeTranslation(1,2,-10)).multiply(s.makeTranslation(...e)).multiply(s.makeRotationFromEuler(new Yi(...t.map(Wt),"XYZ"))).multiply(s.makeScale(n,n,n)).multiply(s.makeTranslation(-8,-8,-8)),i}var $h=({id:i,model:t,dye:e})=>t?"draft":`${i}@${e||""}`;function Kh(i,t,{id:e,model:n,dye:s}){let r=new Zt;r.name=t;let a=Promise.resolve(n||i.thing(`tool-${e}`)).then(o=>{r.item=Ts(i,{...o,elements:o.elements.filter(l=>l.of===t)},s),r.item.tint("tier",Rs[t]),r.add(r.item.root)}).catch(()=>{});return i.waiting.add(a),a.finally(()=>i.waiting.delete(a)),r}function Rx(i,t,e){let n=jh(new Zt,Or[t]||Or.tool),s=n.matrix.clone(),r=new Jt,a=Kh(i,t,e);return n.grow=o=>{n.matrix.copy(s).multiply(r.makeTranslation(3.5,3.5,8)).multiply(r.makeRotationZ(-Math.PI/4)).multiply(r.makeRotationY(Math.PI)).multiply(r.makeScale(o,o,o)),n.matrixWorldNeedsUpdate=!0},n.grow(1),n.add(a),Object.defineProperty(n,"item",{get:()=>a.item}),n}var Cx=[-.8,-.2,.34,.86,1.38];function Px(i,t){let e=new Zt,n=e.tools=Object.keys(Rs).map(a=>Kh(i,a,t)),[s,...r]=n;return e.position.set(0,-8,-5),e.add(...n),e.open=(a,o)=>{for(let l of n)l.visible=l.name!==a;r.forEach((l,c)=>{let h=l.name===a?s:l,u=o*.06+c*1.3,f=Cx[c]+Math.sin(u*.7)*.03,d=11+Math.sin(u)*.5;h.position.set(Math.sin(f)*d,Math.cos(f)*d,c%2?.8:-.8),h.rotation.set(0,Math.sin(u*.5)*.35+(c>1?0:Math.PI),-f,"ZYX"),h.scale.setScalar(.86)})},e}function Ix(i,t){let e=jh(new Zt,Or[t.split("-")[0]]||Or.tool),n=`game/held/${t}.png`;return i.image(n).then(s=>{let{width:r,height:a,data:o}=ss(s),l=16/r,c=[],h=(f,d)=>f>=0&&d>=0&&f<r&&d<a&&o[(d*r+f)*4+3]>25,u=(f,d,g)=>[f*l,16-d*l,g];c.push({pos:[u(0,0,8.5),u(0,a,8.5),u(r,a,8.5),u(r,0,8.5)],uv:[[0,0],[0,1],[1,1],[1,0]]}),c.push({pos:[u(r,0,7.5),u(r,a,7.5),u(0,a,7.5),u(0,0,7.5)],uv:[[1,0],[1,1],[0,1],[0,0]]});for(let f=0;f<a;f++)for(let d=0;d<r;d++){if(!h(d,f))continue;let g=Array(4).fill([(d+.5)/r,(f+.5)/a]),x=(m,p,M,y)=>c.push({pos:[u(m,p,7.5),u(m,p,8.5),u(M,y,8.5),u(M,y,7.5)],uv:g});h(d,f-1)||x(d,f,d+1,f),h(d,f+1)||x(d+1,f+1,d,f+1),h(d-1,f)||x(d,f+1,d,f),h(d+1,f)||x(d+1,f,d+1,f+1)}e.item=new Pn([{map:i.texture(n),frames:1,ticks:1,blend:!1,quads:c}]),e.add(e.item.root)}).catch(()=>{}),e}var Nr=class{constructor(t){this.root=new Zt,this.root.rotation.order="YZX",this.material=Zn(t.texture("game/arrow.png")),this.root.add(new Vt(is("arrow",()=>{let e=[],n=[],s=[],r=[],o=(c,h,u)=>{let f=e.length/3;c.forEach((d,g)=>{e.push(...d.map(x=>x*.05625)),n.push(...h[g]),s.push(...u)}),r.push(f,f+1,f+2,f,f+2,f+3)};o([[-11,-2,-2],[-11,-2,2],[-11,2,2],[-11,2,-2]],[[0,.15625],[.15625,.15625],[.15625,2*.15625],[0,2*.15625]],[-1,0,0]);for(let c of[Math.PI/4,3*Math.PI/4]){let h=Math.cos(c),u=Math.sin(c);o([[-12,-2*h,-2*u],[4,-2*h,-2*u],[4,2*h,2*u],[-12,2*h,2*u]],[[0,0],[.5,0],[.5,.15625],[0,.15625]],[0,1,0])}let l=new me;return l.setAttribute("position",new qt(e,3)),l.setAttribute("uv",new qt(n,2)),l.setAttribute("normal",new qt(s,3)),l.setIndex(r),l}),this.material))}aim(t,e,n,s,r,a,o){this.root.visible=!0,this.root.position.set(t,e,n),this.root.rotation.set(0,Math.atan2(-a,s),Math.atan2(r,Math.hypot(s,a)),"YZX"),this.material.uniforms.light.value=o}},Fr=class{constructor(t){this.kit=t,this.canvas=document.createElement("canvas"),this.map=new Le(this.canvas),Object.assign(this.map,{magFilter:te,minFilter:te,generateMipmaps:!1,flipY:!1,colorSpace:en}),this.mesh=new Vt(new Ke(1,1),Zn(this.map,{glowing:!0,cut:.01,depthWrite:!1})),this.mesh.renderOrder=6,this.mesh.visible=!1,this.letter=document.createElement("canvas"),this.letter.width=this.letter.height=8}write(t,e){let n=this.kit.letters();if(!n)return!1;let s=`${t}|${e}`;if(s===this.id)return!0;this.id=s;let r=[...t].map(f=>f.charCodeAt(0)&255),a=r.reduce((f,d)=>f+n.wide[d],0)+1,{canvas:o,letter:l}=this;(o.width!==a||o.height!==10)&&(o.width=a,o.height=10,this.map.dispose());let c=o.getContext("2d"),h=l.getContext("2d");c.clearRect(0,0,a,10),c.fillStyle="rgba(0,0,0,.35)",c.fillRect(0,0,a,10);let u=1;return r.forEach((f,d)=>{h.globalCompositeOperation="copy",h.imageSmoothingEnabled=!1,h.drawImage(n.image,f%16*n.cell,Math.floor(f/16)*n.cell,n.cell,n.cell,0,0,8,8),h.globalCompositeOperation="source-in",h.fillStyle=`#${e[d].toString(16).padStart(6,"0")}`,h.fillRect(0,0,8,8),c.drawImage(l,u,1),u+=n.wide[f]}),this.mesh.scale.set(a*.025,-.25,1),this.map.needsUpdate=!0,!0}},zr=class{constructor(t,e){this.data=t.game.pets[e],this.root=new Zt,this.moving=[],this.materials=[],this.heads=[],this.data.layers.forEach((n,s)=>{let r=Zn(t.texture(`game/pets/${n.tex}.png`));this.materials.push(r);let a=new Map(n.bones.map(o=>[o.n,new Zt]));for(let o of n.bones){let l=a.get(o.n),c=o.p?n.bones.find(f=>f.n===o.p):null,h=c?c.at:[0,0,0];l.rotation.order="ZYX",l.position.set(o.at[0]-h[0],o.at[1]-h[1],o.at[2]-h[2]);let u=o.rot||[0,0,0];l.rotation.set(u[0],-u[1],-u[2]),o.b?.length&&l.add(new Vt(is(`pet|${e}|${s}|${o.n}`,()=>Es(o.b,n.size,o.at)),r)),(c?a.get(o.p):this.root).add(l),o.m?.length&&this.moving.push({g:l,rest:u,at:l.position.clone(),moves:o.m}),o.n===this.data.head&&this.heads.push({g:l,rest:u,moved:!!o.m?.length})}})}light(t,e=0){for(let n of this.materials)n.uniforms.light.value=t,n.uniforms.hurt.value=e}set(t,e,n,s=0){for(let{g:r,rest:a,at:o,moves:l}of this.moving){let c=[...a],h=[0,0,0];for(let[u,f,d,g,x]of l){let m=f===0?d:f===1?d*e*Math.cos(t*g+x):f===2?d*Math.sin(n*g+x):d*(1-e)*Math.sin(n*g+x);u<3?c[u]+=m:h[u-3]+=m}r.rotation.set(c[0],-c[1],-c[2]),r.position.set(o.x+h[0],o.y+h[1],o.z+h[2])}for(let{g:r,rest:a,moved:o}of this.heads)o||r.rotation.set(a[0],s-a[1],-a[2])}},el={blending:gi,blendEquation:zn,blendSrc:Pr,blendDst:$n,blendSrcAlpha:qo,blendDstAlpha:$n},nl={lit:1,sheet:3,colour:4,light:5},kr=class{constructor(t,e){this.room=0,this.count=0,this.material=new le({uniforms:{map:{value:t}},vertexShader:`${Jn}attribute vec4 paint; edge vec2 vUv; varying vec4 vPaint; void main() { vUv = uv; vPaint = paint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,fragmentShader:`${Jn}uniform sampler2D map; edge vec2 vUv; varying vec4 vPaint; void main() { vec4 c = texture2D(map, vUv) * vPaint; if (c.a < ${e==="sheet"?".1":".004"}) discard; gl_FragColor = c; }`,transparent:!0,side:ye,depthWrite:e==="sheet",...e==="light"?el:{},polygonOffset:e!=="sheet",polygonOffsetFactor:-1,polygonOffsetUnits:-1}),this.mesh=new Vt(new me,this.material),this.mesh.frustumCulled=!1,this.mesh.renderOrder=nl[e],this.grow(64)}grow(t){this.room=t;let{position:e,uv:n,paint:s}=this;this.position=new Float32Array(t*12),this.uv=new Float32Array(t*8),this.paint=new Uint8Array(t*16),e&&(this.position.set(e),this.uv.set(n),this.paint.set(s));let r=new me,a=(l,c,h,u)=>{let f=new Se(c,h,u);f.setUsage(Ch),r.setAttribute(l,f)};a("position",this.position,3),a("uv",this.uv,2),a("paint",this.paint,4,!0);let o=new Uint32Array(t*6);for(let l=0;l<t;l++)o.set([l*4,l*4+1,l*4+2,l*4,l*4+2,l*4+3],l*6);r.setIndex(new Se(o,1)),this.mesh.geometry.dispose(),this.mesh.geometry=r}begin(){this.count=0}corner(t,e,n,s,r,a,o,l){let c=this.count*4+t;this.position[c*3]=e,this.position[c*3+1]=n,this.position[c*3+2]=s,this.uv[c*2]=r,this.uv[c*2+1]=a;let h=this.paint;h[c*4]=o>>16&255,h[c*4+1]=o>>8&255,h[c*4+2]=o&255,h[c*4+3]=Rt(l,0,1)*255}next(){++this.count>=this.room&&this.grow(this.room*2)}quad(t,e,n,s=0,r=0,a=1,o=1,l=e,c=n){this.corner(0,t[0],t[1],t[2],s,r,e,n),this.corner(1,t[3],t[4],t[5],a,r,e,n),this.corner(2,t[6],t[7],t[8],a,o,l,c),this.corner(3,t[9],t[10],t[11],s,o,l,c),this.next()}end(){let t=this.mesh.geometry;if(this.mesh.visible=this.count>0,!!this.count){t.setDrawRange(0,this.count*6);for(let[e,n]of[["position",12],["uv",8],["paint",16]]){let s=t.attributes[e];s.updateRange.offset=0,s.updateRange.count=this.count*n,s.needsUpdate=!0}}}},he=6;function Qh(i){let{width:t,height:e,data:n}=ss(i),s=(l,c)=>l>=0&&c>=0&&l<t&&c<e&&n[(c*t+l)*4+3]>25,r=[],a=[];for(let l=0;l<he;l++)r.push([l/he,0,(l+1)/he,1]);let o=l=>Math.min(he-1,Math.floor(l*he/t));for(let l=0;l<=e;l++)for(let c of[!0,!1]){let h=-1;for(let u=0;u<=t;u++){let f=u<t&&(c?s(u,l)&&!s(u,l-1):s(u,l-1)&&!s(u,l));if(h>=0&&(!f||o(u)!==o(h))){let d=(c?l+.5:l-.5)/e;a.push({u0:h/t,u1:u/t,v0:l/e,v1:l/e,t:[h/t,d,u/t,d],up:c?1:-1}),h=-1}f&&h<0&&(h=u)}}for(let l=0;l<=t;l++)for(let c of[!0,!1]){let h=-1;for(let u=0;u<=e;u++){let f=u<e&&(c?s(l-1,u)&&!s(l,u):s(l,u)&&!s(l-1,u));if(h>=0&&!f){let d=(c?l-.5:l+.5)/t;a.push({u0:l/t,u1:l/t,v0:h/e,v1:u/e,t:[d,h/e,d,u/e],out:c?1:-1}),h=-1}f&&h<0&&(h=u)}}return{faces:r,edges:a,texel:1/t}}function tu(i,t){let e=[0],n=[0],s=[];for(let r=0;r<he;r++){let a=t((r+.5)/he);s.push(a),e.push(e[r]+Math.cos(a)*i/he),n.push(n[r]+Math.sin(a)*i/he)}return{x:e,z:n,a:s}}function eu(i,t,e){let n=Rt(t,0,1)*he,s=Math.min(he-1,Math.floor(n)),r=n-s,a=i.a[s],o=r<.5?i.a[Math.max(0,s-1)]:i.a[Math.min(he-1,s+1)],l=tt(Math.abs(r-.5),a,o);return[tt(r,i.x[s],i.x[s+1])-Math.sin(l)*e,tt(r,i.z[s],i.z[s+1])+Math.cos(l)*e,l]}function Lx(i,t){let e=t?"solid":"flat";if(i[e])return i[e];let n=[],s=[],r=[],a=[],o=(c,h,u,f)=>{let d=n.length/3;c.forEach((g,x)=>{n.push(...g),s.push(...h[x]),r.push(...u,f)}),a.push(d,d+1,d+2,d,d+2,d+3)};for(let c of[1,-1]){for(let[h,u,f,d]of i.faces)for(let g of[1,-1])o([[h,u,g],[f,u,g],[f,d,g],[h,d,g]],[[h,u],[f,u],[f,d],[h,d]],[0,0,-g],c);if(t)for(let h of i.edges){let[u,f,d,g]=h.t;o([[h.u0,h.v0,1],[h.u1,h.v1,1],[h.u1,h.v1,-1],[h.u0,h.v0,-1]],[[u,f],[d,g],[d,g],[u,f]],[h.out||0,h.up||0,0],c)}}let l=i[e]=new me;return l.setAttribute("position",new qt(n,3)),l.setAttribute("uv",new qt(s,2)),l.setAttribute("way",new qt(r,4)),l.setIndex(a),l}var Br=class extends Vt{constructor(t,e,n,s){let r=s==="lit";super(Lx(e,r),new le({uniforms:{map:{value:t},light:{value:1},hurt:{value:0},tint:{value:new Ct(1,1,1)},alpha:{value:1},jointX:{value:new Float32Array(he+1)},jointZ:{value:new Float32Array(he+1)},turn:{value:new Float32Array(he)},box:{value:new oe(.1+n.top,n.height,e.texel*n.span/2,n.roll||0)}},vertexShader:`${Jn}${Zh}
attribute vec4 way; edge vec2 vUv; varying float vShade;
uniform float jointX[${he+1}], jointZ[${he+1}], turn[${he}]; uniform vec4 box;
void main() {
  float s = clamp(position.x, 0., 1.) * ${he}.; int i = int(min(${he-1}., floor(s))); float f = s - float(i), side = way.w;
  float near = f < .5 ? turn[i > 0 ? i - 1 : 0] : turn[i < ${he-1} ? i + 1 : i], a = mix(turn[i], near, abs(f - .5)), off = position.z * box.z;
  float x = mix(jointX[i], jointX[i + 1], f) - sin(a) * off, z = mix(jointZ[i], jointZ[i + 1], f) + cos(a) * off;
  float middle = box.x + box.y * .5, dy = box.x + position.y * box.y - middle, c = cos(box.w), q = sin(box.w);
  vec3 p = vec3(side * (.05 + x * c - dy * q), -(middle + x * q + dy * c), -(.15 + z)) * 16.;
  vec3 n = way.z != 0. ? vec3(side * sin(a), 0., cos(a)) * way.z : vec3(side * way.x, way.y, 0.);
  vUv = uv;
  vShade = ${r?"shade(normalize(mat3(modelMatrix) * n))":"1."};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`,fragmentShader:`${Jn}
uniform sampler2D map; uniform float light, hurt, alpha; uniform vec3 tint; edge vec2 vUv; varying float vShade;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < ${r?".1":".02"}) discard;
  ${r?"gl_FragColor = vec4(mix(c.rgb * tint * vShade * light, vec3(1., 0., 0.), hurt * .3), c.a);":"gl_FragColor = vec4(c.rgb * tint, c.a * alpha);"}
}`,transparent:!0,side:ye,depthWrite:r,...s==="light"?el:{},polygonOffset:!r,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),this.frustumCulled=!1,this.renderOrder=nl[s]}paint(t,e,n,s,r){let a=this.material.uniforms;a.jointX.value=t.x,a.jointZ.value=t.z,a.turn.value=t.a,a.tint.value.setRGB((e>>16&255)/255,(e>>8&255)/255,(e&255)/255),a.alpha.value=Math.min(1,n),a.light.value=s,a.hurt.value=r?1:0,this.visible=!0}},Vr=class extends Vt{constructor(t,e,n){super(is(`elytra-glow${e}`,()=>{let s=[],r=[],a=[];for(let[l,c,h]of[[-3.06,36,1],[1.06,24,-1]])for(let u=0;u<=20;u++)for(let f=0;f<=5;f++){let d=f/5,g=u/20,x=s.length/3;s.push((d*12-11)*e,1-g*22,l),r.push((h>0?c+10-d*10:c+d*10)/64,(2+g*20)/32),u<20&&f<5&&a.push(x,x+1,x+7,x,x+7,x+6)}let o=new me;return o.setAttribute("position",new qt(s,3)),o.setAttribute("uv",new qt(r,2)),o.setIndex(a),o}),new le({uniforms:{map:{value:t},alpha:{value:1},time:{value:0},mode:{value:0},own:{value:new Ct(1,1,1)},list:{value:Array.from({length:6},()=>new Ct(1,1,1))},count:{value:1},run:{value:new oe}},vertexShader:`${Jn}
uniform float time, count; uniform int mode; uniform vec3 own, list[6]; uniform vec4 run; edge vec2 vUv; varying vec3 vTone;
vec3 rainbow(float h) { vec3 p = abs(fract(vec3(h) + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return mix(vec3(1.), clamp(p - 1., 0., 1.), .85); }
vec3 tone(vec2 at) {
  float t = time * run.x + at.y * run.y + at.x * run.z;
  if (mode == 1) return rainbow(fract(t));
  if (mode == 2) { float k = fract(t) * count; int i = int(k), j = i + 1 < int(count) ? i + 1 : 0; return mix(list[i], list[j], fract(k)); }
  if (mode == 3) {
    float line = fract(at.y * run.y - time * run.x * 3.);
    return mix(own, list[1], pow(max(0., sin(time * 1.7 + at.y * 5.)), 8.)) * (line < .5 ? 1. : .35);
  }
  return own * (run.w + (1. - run.w) * (.5 + .5 * sin(time * run.x + at.y * run.y)));
}
void main() {
  vUv = uv;
  vTone = tone(uv);
  float jump = mode == 3 && sin(time * 9.) > .93 ? .6 : 0.;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(jump, 0., 0.), 1.);
}`,fragmentShader:`${Jn}uniform sampler2D map; uniform float alpha; edge vec2 vUv; varying vec3 vTone; void main() { vec4 c = texture2D(map, vUv); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb * vTone, c.a * alpha); }`,transparent:!0,side:ye,depthWrite:!1,...n==="light"?el:{},polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),this.frustumCulled=!1,this.renderOrder=nl[n]}paint(t,e,n,s,r){let a=this.material.uniforms,o=(l,c)=>l.setRGB((c>>16&255)/255,(c>>8&255)/255,(c&255)/255);a.time.value=s,a.alpha.value=r,a.mode.value=Math.max(0,["dim","hue","wave","scan"].indexOf(t.mode)),a.run.value.set(t.speed||0,t.v||0,t.u||0,t.low||0),o(a.own.value,e),a.count.value=Math.max(1,n.length),n.forEach((l,c)=>o(a.list.value[c],l)),this.visible=!0}};var Ut=Math.PI*2,tt=(i,t,e)=>t+(e-t)*i,Rt=(i,t,e)=>i<t?t:i>e?e:i,K=Math.random,Xt=()=>K()*2-1,Wt=i=>i*Math.PI/180,Me=(i,t,e)=>{e=Rt(e,0,1);let n=s=>Math.round((i>>s&255)*(1-e)+(t>>s&255)*e)<<s;return n(16)|n(8)|n(0)},Ge=(i,t,e)=>Math.round(Rt(i,0,1)*255)<<16|Math.round(Rt(t,0,1)*255)<<8|Math.round(Rt(e,0,1)*255);function Ps(i,t,e){i=(i-Math.floor(i))*6;let n=Math.floor(i),s=i-n,r=e*(1-t),a=e*(1-s*t),o=e*(1-(1-s)*t),[l,c,h]=[[e,o,r],[a,e,r],[r,e,o],[r,a,e],[o,r,e],[e,r,a]][n%6];return Ge(l,c,h)}function Wr(i,t){t=(t-Math.floor(t))*i.length;let e=Math.floor(t);return Me(i[e%i.length],i[(e+1)%i.length],t-e)}var nu=new Map;function He(i){let t=nu.get(i);return t===void 0&&(t=/^#[0-9a-f]{6}$/i.test(i)?parseInt(i.slice(1),16):16777215,nu.set(i,t)),t}function ge(i,t,e=16777215){if(i==null)return e;if(Array.isArray(i))return ge(i[Math.floor(K()*i.length)],t,e);if(i==="own")return t;if(i==="rainbow")return Ps(K(),.75,1);let n=i.indexOf("~");if(n>0){let s=i.lastIndexOf(":");return Me(ge(i.slice(0,n),t),ge(i.slice(n+1,s),t),Number(i.slice(s+1)))}return He(i)}function iu(i){let[t,e,n]=[i>>16&255,i>>8&255,i&255].map(o=>(o/=255)<=.04045?o/12.92:((o+.055)/1.055)**2.4),s=Math.cbrt(.4122214708*t+.5363325363*e+.0514459929*n),r=Math.cbrt(.2119034982*t+.6806995451*e+.1073969566*n),a=Math.cbrt(.0883024619*t+.2817188376*e+.6299787005*n);return[.2104542553*s+.793617785*r-.0040720468*a,1.9779984951*s-2.428592205*r+.4505937099*a,.0259040371*s+.7827717662*r-.808675766*a]}function Ux([i,t,e]){let n=(i+.3963377774*t+.2158037573*e)**3,s=(i-.1055613458*t-.0638541728*e)**3,r=(i-.0894841775*t-1.291485548*e)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]}function au(i,t){let[e,n,s]=iu(i),[r,a,o]=iu(t),l=Math.hypot(n,s),c=Math.hypot(a,o),h=e+(r-e)*.45*Math.min(1,l/.15),u=l*Math.min(1.15,c/.12)/(c||1),f;for(let d=0;d<24&&!(f=Ux([h,a*u,o*u])).every(g=>g>-.002&&g<1.002);d++,u*=.88);return Ge(...f.map(d=>(d=Rt(d,0,1))<=.0031308?d*12.92:1.055*d**(1/2.4)-.055))}var su=new WeakMap;function ou(i,t){if(!i||!t)return i;let e=su.get(i);if(e||su.set(i,e=new Map),!e.has(t)){let n=He(t),s=o=>`#${o.toString(16).padStart(6,"0")}`,r=s(Me(n,16777215,.5)),a=JSON.parse(JSON.stringify(i).replace(/#[0-9a-f]{6}/gi,o=>s(au(He(o),n))));for(let o of[a.emit,a.steps,a.tips].flat())o?.art&&!o.color&&(o.color=r);for(let o of a.pairs||[])for(let l of["art","glow"])o[l]&&(o[l]+=`@${t.slice(1)}`);a.dye=t.slice(1),e.set(t,a)}return e.get(t)}var lu={size:[50,160],speed:[30,250],glow:[0,160],amount:[20,200]},ru=()=>({size:1,speed:1,glow:1,amount:1,color:"",dye:""});function Is(i){let t={};if(i&&typeof i=="object")return Object.fromEntries(Object.entries(i).map(([e,n])=>[e,{...ru(),...n}]));for(let e of String(i||"").split(";")){let[n,s]=e.split("=");if(!/^[a-z]+$/.test(n)||!s)continue;let r=t[n]=ru();for(let a of s.split(",")){let[o,l]=a.split(":"),c=lu[o];c&&/^\d+$/.test(l)?r[o]=Rt(Number(l),...c)/100:o==="color"&&/^(rainbow|[0-9a-f]{6})$/.test(l)?r.color=l==="rainbow"?l:`#${l}`:o==="dye"&&/^[0-9a-f]{6}$/.test(l)&&(r.dye=`#${l}`)}}return t}function al(i){return Object.entries(i).map(([t,e])=>{let n=Object.keys(lu).filter(s=>e[s]!=null&&Math.round(e[s]*100)!==100).map(s=>`${s}:${Math.round(e[s]*100)}`);for(let s of["color","dye"])e[s]&&n.push(`${s}:${e[s].replace("#","")}`);return n.length?`${t}=${n.join(",")}`:""}).filter(Boolean).join(";")}var rs=i=>Array.isArray(i)?i[0]+K()*(i[1]-i[0]):i;function sl(i,t){let e=document.createElement("canvas");return e.width=i,e.height=t,e}function ss(i,t=i.width,e=i.height){let n=sl(t,e),s=n.getContext("2d",{willReadFrequently:!0});return s.imageSmoothingEnabled=!1,s.drawImage(i,0,0,t,e),s.getImageData(0,0,t,e)}function Cs(i,t,e){let n=new Uint8Array(i*t*4);for(let r=0;r<t;r++)for(let a=0;a<i;a++){let o=e(a,r),l=(r*i+a)*4,[c,h,u,f]=typeof o=="number"?[255,255,255,Rt(o,0,1)*255]:o;n.set([c,h,u,Math.round(f)],l)}let s=new Ar(n,i,t,je);return s.magFilter=s.minFilter=we,s.colorSpace=en,s.needsUpdate=!0,s}var il=(i,t)=>Cs(i,i,(e,n)=>{let s=(i-1)/2,r=Math.hypot(e-s,n-s)/(i/2);return r>=1?0:t(r)}),Dx=[".....######.....","...##########...","..############..",".##############.",".##############.",".###ee####ee###.",".###ee####ee###.",".##############.",".######ee######.",".##############.",".##############.",".##############.",".##############.",".##############.",".##.####.####.#.","..#..##...##..#."],Ox={glow:()=>il(64,i=>(1-i)**2.2),ring:()=>il(64,i=>{let t=Math.abs(i-.8)/.14;return t>=1?0:(1-t*t)**2}),disc:()=>il(64,i=>Rt((1-i)/.12,0,1)),ribbon:()=>Cs(16,4,i=>Math.max(0,1-Math.abs(2*(i+.5)/16-1))**1.4),spark:()=>Cs(32,32,(i,t)=>{let e=Math.abs(i-15.5)/16,n=Math.abs(t-15.5)/16,s=Math.max(Math.max(0,1-9*n)*Math.max(0,1-e),Math.max(0,1-9*e)*Math.max(0,1-n));return Math.max(0,1-Math.hypot(e,n))**3+.9*s}),white:()=>Cs(4,4,()=>1),ghost:()=>{let i=Cs(16,16,(t,e)=>{let n=Dx[e][t];return n==="#"?[255,255,255,230]:n==="e"?[20,24,40,230]:0});return i.magFilter=i.minFilter=te,i}},rl=class{constructor(t="/static/looks/",e=""){this.base=t,this.origin="",this.query=e?`?v=${e}`:"",this.made=new Map,this.pictures=new Map,this.waiting=new Set,this.shapes=new Map,this.things=new Map}url(t){return t.startsWith("/")?this.origin+t:/^[a-z][a-z+.-]*:/.test(t)?t:this.base+t+this.query}async load(){let[t,e]=await Promise.all(["looks.json","game/game.json"].map(async n=>{let s=await fetch(this.url(n),{credentials:"omit"});if(!s.ok)throw new Error(`${n}: ${s.status}`);return s.json()}));return this.looks=t,this.game=e,this}light(t){return this.made.has(t)||this.made.set(t,Ox[t]()),this.made.get(t)}image(t){let e=this.pictures.get(t);return e||(e=new Promise((n,s)=>{let r=new Image;t.startsWith("data:")||(r.crossOrigin="anonymous"),r.onload=()=>n(r),r.onerror=()=>s(new Error(`picture ${t}`)),r.src=this.url(t)}),this.pictures.set(t,e),this.waiting.add(e),e.catch(()=>{}).finally(()=>this.waiting.delete(e))),e}texture(t,{smooth:e=!1,repeat:n=!1,change:s=null,key:r=""}={}){let a=`${t}|${r}|${e}|${n}`,o=this.made.get(a);if(!o){o=new Le,o.magFilter=e?we:te,o.minFilter=e?we:n?ms:te,o.generateMipmaps=n,o.flipY=!1,o.colorSpace=en,n&&(o.wrapS=o.wrapT=qn),this.made.set(a,o);let l=this.image(t).then(async c=>{o.image=s?await s(c):c,o.needsUpdate=!0,o.userData.ready=!0}).catch(()=>{o.userData.failed=!0});o.userData.wait=l,this.waiting.add(l),l.finally(()=>this.waiting.delete(l))}return o}thing(t){let e=this.things.get(t);return e||(e=fetch(this.url(`things/${t}.json`),{credentials:"omit"}).then(n=>{if(!n.ok)throw new Error(`${t}: ${n.status}`);return n.json()}),this.things.set(t,e),e.catch(()=>this.things.delete(t))),e}plumage(t,e){return this.texture(t,e?{key:e,change:n=>{let s=sl(n.width,n.height),r=s.getContext("2d"),a=ss(n),o=new Map,l=He(e);for(let c=0;c<a.data.length;c+=4)if(a.data[c+3]){let h=a.data[c]<<16|a.data[c+1]<<8|a.data[c+2];o.has(h)||o.set(h,au(h,l));let u=o.get(h);a.data[c]=u>>16,a.data[c+1]=u>>8&255,a.data[c+2]=u&255}return r.putImageData(a,0,0),s}}:{})}wing(t){return this.shapes.has(t)||(this.shapes.set(t,null),this.image(t).then(e=>this.shapes.set(t,Qh(e))).catch(()=>{})),this.shapes.get(t)}async feather(t){this.wing(t),await this.image(t),await this.texture(t).userData.wait}drop(t){this.pictures.delete(t),this.shapes.delete(t);for(let[e,n]of this.made)e.startsWith(`${t}|`)&&(n.dispose(),this.made.delete(e))}async settled(){for(;this.waiting.size;)await Promise.allSettled([...this.waiting])}neonElytra(t){return this.texture("game/elytra.png",{key:t?"neon-full":"neon",change:e=>{let n=ss(e),{width:s,height:r,data:a}=n,o=(u,f)=>u>=0&&f>=0&&u<s&&f<r&&a[(f*s+u)*4+3]>25,l=sl(s,r),c=l.getContext("2d"),h=c.createImageData(s,r);for(let u=0;u<r;u++)for(let f=0;f<s;f++){if(!o(f,u))continue;let g=!o(f-1,u)||!o(f+1,u)||!o(f,u-1)||!o(f,u+1)?1:u%4===0?t?.75:.55:t?.5:.16;h.data.set([255,255,255,Math.round(g*255)],(u*s+f)*4)}return c.putImageData(h,0,0),l}})}letters(){return this.font===void 0&&(this.font=null,this.image("game/ascii.png").then(t=>{let{width:e,data:n}=ss(t),s=e/16,r=[];for(let a=0;a<256;a++){let o=0;for(let l=0;l<s;l++)for(let c=0;c<s;c++)n[((Math.floor(a/16)*s+c)*e+a%16*s+l)*4+3]>25&&(o=l+1);r.push(a===32?4:o*8/s+1)}this.font={image:t,cell:s,wide:r}}).catch(()=>{})),this.font}sprite(t){let{sprites:e}=this.looks,n=Math.max(0,e.indexOf(t)),s=1/Math.ceil(e.length/8);return[n%8/8,Math.floor(n/8)*s,1/8,s]}particle(t,e){let n=this.game.particles[t],[s,r,a,o]=this.game.sprites[n[Rt(e,0,n.length-1)]],[l,c]=this.game.atlas;return[s/l,r/c,a/l,o/c]}},Gr=new Map;function ol(i,t){let e=`${i}|${t||""}`;if(!Gr.has(e)){let n=new rl(i,t).load();n.catch(()=>Gr.delete(e)),Gr.set(e,n)}return Gr.get(e)}var ll={finishes:{gloss:{title:"\u0413\u043B\u044F\u043D\u0435\u0446",en:"Gloss",made:[.3,0,1,0,0]},metal:{title:"\u041C\u0435\u0442\u0430\u043B\u043B\u0438\u043A",en:"Metallic",made:[.36,.72,1,0,6]},pearl:{title:"\u041F\u0435\u0440\u043B\u0430\u043C\u0443\u0442\u0440",en:"Pearl",made:[.3,.3,1,0,7]},shift:{title:"\u0425\u0430\u043C\u0435\u043B\u0435\u043E\u043D",en:"Chameleon",made:[.3,.8,1,0,9]},satin:{title:"\u0421\u0430\u0442\u0438\u043D",en:"Satin",made:[.4,.55,.1,0,0]},matt:{title:"\u041C\u0430\u0442",en:"Matt",made:[.66,0,0,0,0]},chrome:{title:"\u0425\u0440\u043E\u043C",en:"Chrome",made:[.045,1,0,0,0]},carbon:{title:"\u041A\u0430\u0440\u0431\u043E\u043D",en:"Carbon",made:[.34,.15,1,0,4]},brushed:{title:"\u0428\u043B\u0438\u0444\u043E\u0432\u0430\u043D\u043D\u044B\u0439",en:"Brushed",made:[.28,1,0,0,0]},leather:{title:"\u041A\u043E\u0436\u0430",en:"Leather",made:[.42,0,0,0,3]},suede:{title:"\u0417\u0430\u043C\u0448\u0430",en:"Suede",made:[.96,0,0,0,10]},wood:{title:"\u041B\u0430\u043A\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u043E\u0435 \u0434\u0435\u0440\u0435\u0432\u043E",en:"Lacquered wood",made:[.16,0,1,0,2]},pores:{title:"\u0414\u0435\u0440\u0435\u0432\u043E \u0431\u0435\u0437 \u043B\u0430\u043A\u0430",en:"Open-pored wood",made:[.6,0,0,0,2]},light:{title:"\u0421\u0432\u0435\u0442",en:"Light",made:[null,null,null,null,null]},clear:{title:"\u041F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u044B\u0435",en:"Clear",made:[0,0,0,.9,0]},smoke:{title:"\u0422\u043E\u043D\u0438\u0440\u043E\u0432\u043A\u0430",en:"Tinted",made:[0,0,0,.55,0]},dark:{title:"\u0413\u043B\u0443\u0445\u0430\u044F \u0442\u043E\u043D\u0438\u0440\u043E\u0432\u043A\u0430",en:"Blacked out",made:[0,0,0,.16,0]}},zones:[{id:"body",title:"\u041A\u0443\u0437\u043E\u0432",en:"Body",icon:"car",stuff:{paint:1},beside:{},finishes:["gloss","metal","pearl","shift","satin","matt","chrome","carbon"]},{id:"second",title:"\u0412\u0442\u043E\u0440\u043E\u0439 \u0446\u0432\u0435\u0442",en:"Second colour",icon:"layers",stuff:{paint2:1},beside:{},finishes:["gloss","metal","pearl","shift","satin","matt","chrome","carbon"]},{id:"line",title:"\u041F\u043E\u043B\u043E\u0441\u0430 \u043D\u0430 \u0431\u043E\u0440\u0442\u0443",en:"Pinstripe",icon:"pen",stuff:{line:1},beside:{},finishes:["brushed","chrome","gloss","satin","matt"]},{id:"trim",title:"\u0425\u0440\u043E\u043C \u043A\u0443\u0437\u043E\u0432\u0430",en:"Brightwork",icon:"sparkles",stuff:{trim:1},beside:{},finishes:["chrome","brushed","satin","gloss","metal","matt","carbon"]},{id:"rims",title:"\u0414\u0438\u0441\u043A\u0438",en:"Wheels",icon:"circle",stuff:{rim:1},beside:{},finishes:["chrome","brushed","satin","gloss","metal","matt","carbon"]},{id:"nuts",title:"\u0413\u0430\u0439\u043A\u0438 \u0438 \u044D\u043C\u0431\u043B\u0435\u043C\u0430",en:"Nuts and badge",icon:"star",stuff:{accent:1},beside:{},finishes:["chrome","brushed","satin","gloss","metal","matt","carbon"]},{id:"brakes",title:"\u0421\u0443\u043F\u043F\u043E\u0440\u0442\u044B",en:"Calipers",icon:"target",stuff:{caliper:1},beside:{},finishes:["gloss","metal","satin","matt"]},{id:"glass",title:"\u0421\u0442\u0451\u043A\u043B\u0430",en:"Glass",icon:"square",stuff:{glass:1},beside:{},finishes:["clear","smoke","dark"]},{id:"seats",title:"\u0421\u0438\u0434\u0435\u043D\u044C\u044F \u0438 \u0434\u0432\u0435\u0440\u0438",en:"Seats and doors",icon:"bed",stuff:{leather:1,quilt:1.08},beside:{},finishes:["leather","suede"]},{id:"dash",title:"\u041F\u0430\u043D\u0435\u043B\u044C \u0438 \u043A\u043E\u0432\u0440\u044B",en:"Board and carpets",icon:"sliders",stuff:{leather2:1},beside:{piping:1.6,carpet:1.8,mat:2.4},finishes:["leather","suede"]},{id:"wood",title:"\u0412\u0441\u0442\u0430\u0432\u043A\u0438",en:"Inlays",icon:"leaf",stuff:{wood:1},beside:{},finishes:["wood","pores","carbon","gloss","brushed"]},{id:"light",title:"\u0421\u0432\u0435\u0442 \u0432 \u0441\u0430\u043B\u043E\u043D\u0435",en:"Light in the cabin",icon:"bulb",stuff:{glow:1},beside:{},finishes:["light"]},{id:"neon",title:"\u0421\u0432\u0435\u0442 \u043F\u043E\u0434 \u0434\u043D\u0438\u0449\u0435\u043C",en:"Light under the car",icon:"sun",stuff:{},beside:{},finishes:["light"]}],tones:{skin:[{title:"\u041E\u0431\u0441\u0438\u0434\u0438\u0430\u043D",en:"Obsidian",colour:"0b0b0d"},{title:"\u0413\u0440\u0430\u0444\u0438\u0442",en:"Graphite",colour:"2b2d31"},{title:"\u0422\u0438\u0442\u0430\u043D",en:"Titanium",colour:"6f7278"},{title:"\u0421\u0435\u0440\u0435\u0431\u0440\u043E",en:"Silver",colour:"b9bdc3"},{title:"\u0416\u0435\u043C\u0447\u0443\u0433",en:"Pearl",colour:"f2f1ec"},{title:"\u0421\u043B\u043E\u043D\u043E\u0432\u0430\u044F \u043A\u043E\u0441\u0442\u044C",en:"Ivory",colour:"e8dcc2"},{title:"\u0428\u0430\u043C\u043F\u0430\u043D\u044C",en:"Champagne",colour:"cdb083"},{title:"\u0417\u043E\u043B\u043E\u0442\u043E",en:"Gold",colour:"b98532"},{title:"\u041C\u0435\u0434\u044C",en:"Copper",colour:"96461f"},{title:"\u0428\u043E\u043A\u043E\u043B\u0430\u0434",en:"Chocolate",colour:"2c170d"},{title:"\u0412\u0438\u0448\u043D\u044F",en:"Cherry",colour:"42060f"},{title:"\u0420\u0443\u0431\u0438\u043D",en:"Ruby",colour:"a00c18"},{title:"\u0417\u0430\u043A\u0430\u0442",en:"Sunset",colour:"d8490d"},{title:"\u041C\u0451\u0434",en:"Honey",colour:"e2a313"},{title:"\u041B\u0430\u0439\u043C",en:"Lime",colour:"7fae12"},{title:"\u0418\u0437\u0443\u043C\u0440\u0443\u0434",en:"Emerald",colour:"0a6b3f"},{title:"\u0422\u0451\u043C\u043D\u044B\u0439 \u043B\u0435\u0441",en:"Deep forest",colour:"07281b"},{title:"\u0411\u0438\u0440\u044E\u0437\u0430",en:"Turquoise",colour:"0d8a90"},{title:"\u041B\u0451\u0434",en:"Ice",colour:"8fc4e0"},{title:"\u041A\u043E\u0431\u0430\u043B\u044C\u0442",en:"Cobalt",colour:"143da8"},{title:"\u041F\u043E\u043B\u043D\u043E\u0447\u044C",en:"Midnight",colour:"0a1430"},{title:"\u0410\u043C\u0435\u0442\u0438\u0441\u0442",en:"Amethyst",colour:"5a22a6"},{title:"\u0411\u0430\u043A\u043B\u0430\u0436\u0430\u043D",en:"Aubergine",colour:"260b30"},{title:"\u041F\u0438\u043E\u043D",en:"Peony",colour:"c0246f"}],cabin:[{title:"\u0427\u0451\u0440\u043D\u0430\u044F",en:"Black",colour:"121214"},{title:"\u0413\u0440\u0430\u0444\u0438\u0442",en:"Graphite",colour:"33353a"},{title:"\u0414\u044B\u043C",en:"Smoke",colour:"6d6f74"},{title:"\u041C\u043E\u043B\u043E\u043A\u043E",en:"Milk",colour:"e4dccb"},{title:"\u041F\u0435\u0441\u043E\u043A",en:"Sand",colour:"c0a581"},{title:"\u041A\u0430\u0440\u0430\u043C\u0435\u043B\u044C",en:"Caramel",colour:"9a5f30"},{title:"\u041A\u043E\u043D\u044C\u044F\u043A",en:"Cognac",colour:"6d3517"},{title:"\u0428\u043E\u043A\u043E\u043B\u0430\u0434",en:"Chocolate",colour:"2f1a10"},{title:"\u0411\u043E\u0440\u0434\u043E",en:"Bordeaux",colour:"4a1318"},{title:"\u041A\u0440\u0430\u0441\u043D\u0430\u044F",en:"Red",colour:"9c1019"},{title:"\u0421\u0438\u043D\u044F\u044F",en:"Navy",colour:"13203f"},{title:"\u0417\u0435\u043B\u0451\u043D\u0430\u044F",en:"Green",colour:"12301f"}],light:[{title:"\u0421\u0432\u0435\u0447\u0430",en:"Candle",colour:"ffb066"},{title:"\u0411\u0435\u043B\u044B\u0439",en:"White",colour:"fff0dc"},{title:"\u041B\u0451\u0434",en:"Ice",colour:"8fd4ff"},{title:"\u0421\u0438\u043D\u0438\u0439",en:"Blue",colour:"2a5cff"},{title:"\u0424\u0438\u043E\u043B\u0435\u0442\u043E\u0432\u044B\u0439",en:"Violet",colour:"8a3cff"},{title:"\u0420\u043E\u0437\u043E\u0432\u044B\u0439",en:"Pink",colour:"ff3ca6"},{title:"\u041A\u0440\u0430\u0441\u043D\u044B\u0439",en:"Red",colour:"ff2a1c"},{title:"\u042F\u043D\u0442\u0430\u0440\u044C",en:"Amber",colour:"ff9416"},{title:"\u041B\u0430\u0439\u043C",en:"Lime",colour:"9cff2a"},{title:"\u0418\u0437\u0443\u043C\u0440\u0443\u0434",en:"Emerald",colour:"18ff8c"}]}};var cu={paint:[.01,.01,.012,.3,0,1,0,0],paint2:[.04,.041,.046,.34,.7,1,0,0],line:[.8,.52,.2,.25,1,0,0,0],chrome:[.86,.87,.89,.045,1,0,0,0],trim:[.86,.87,.89,.045,1,0,0,0],rim:[.86,.87,.89,.045,1,0,0,0],accent:[.86,.57,.22,.1,1,0,0,0],mirror:[.9,.92,.94,.01,1,0,0,0],satin:[.5,.51,.53,.28,1,0,0,0],dark:[.055,.055,.06,.3,1,0,0,0],gold:[.86,.57,.22,.1,1,0,0,0],black:[.008,.008,.009,.08,0,.6,0,0],matt:[.014,.014,.015,.55,0,0,0,0],gap:[.002,.002,.002,.9,0,0,0,0],glass:[.03,.036,.04,0,0,0,.55,0],clear:[.95,.97,1,0,0,0,1,0],tyre:[.016,.016,.017,.62,0,0,0,0],white:[.78,.77,.73,.5,0,0,0,0],lamp:[1,.97,.92,.3,0,0,0,14],ruby:[.45,.003,.005,.04,0,1,0,.28],amber:[1,.32,.02,.3,0,0,0,2],wink:[.03,.0092,6e-4,.2,0,1,0,66,8],beam:[.1,.097,.092,.15,0,1,0,140],leather:[.52,.4,.29,.42,0,0,0,0,3],leather2:[.055,.016,.018,.4,0,0,0,0,3],quilt:[.56,.43,.31,.4,0,0,0,0,3],piping:[.09,.022,.026,.35,0,0,0,0],crystal:[.92,.96,1,0,0,0,.9,0],paint3:[.42,.012,.02,.25,0,1,0,0],mat:[.13,.045,.046,.95,0,0,0,0,5],insulation:[.02,.02,.021,.92,0,0,0,0],cast:[.6,.61,.62,.34,1,0,0,0],brass:[.72,.5,.22,.22,1,0,0,0],anodised:[.42,.012,.02,.22,1,0,0,0],milk:[.62,.6,.54,.35,0,0,0,0],blue:[.02,.16,.62,.35,0,0,0,.1],strap:[.03,.028,.028,.62,0,0,0,0],red:[.62,.012,.01,.35,0,0,0,.1],dial:[.006,.006,.008,.3,0,0,0,0],ivory:[.95,.9,.78,.5,0,0,0,1.1],street:[.1,.24,.36,.5,0,0,0,.8],route:[1,.62,.16,.5,0,0,0,1.8],light:[1,.9,.74,.4,0,0,0,2.6],sky:[.01,.012,.022,.85,0,0,0,0,1],suede:[.013,.013,.016,.96,0,0,0,0],carpet:[.1,.03,.032,.95,0,0,0,0,5],wood:[.16,.055,.022,.16,0,1,0,0,2],net:[.35,.36,.37,.35,1,0,0,0],gauges:[.05,.1,.16,.1,0,0,0,1.2],map:[.01,.026,.042,.08,0,0,0,.9],screen:[.004,.005,.008,.05,0,0,0,0],glow:[1,.6,.26,.5,0,0,0,1.6],stars:[.95,.97,1,.5,0,0,0,6],disc:[.32,.32,.33,.22,1,0,0,0],caliper:[.8,.5,.16,.2,.6,1,0,0],plate:[.82,.82,.8,.4,0,0,0,0]};function zx(i){let t=new DataView(i);if(t.getUint32(0)!==1128354353)throw new Error("This is not a car");let e=t.getUint32(4,!0),n=JSON.parse(new TextDecoder().decode(new Uint8Array(i,8,e))),s=new Uint8Array(i),r=8+e,a=(c,h,u)=>{let f=0;for(let d=0;d<c;d++){let g=0;for(let x=h-1;x>=0;x--)g=g*256+s[r+x*c+d];f+=g%2?-(g+1)/2:g/2,u(d,f)}r+=c*h},o=r,l=n.levels.map(c=>{let h=o;return o+=c.size,{...c,open(){if(this.index)return this;r=h;let u=c.corners,f=new ArrayBuffer(u*12),d=new Uint16Array(f),g=new Int8Array(f),x=new Uint8Array(f);for(let p=0;p<3;p++)a(u,2,(M,y)=>{d[M*6+p]=y});for(let p=0;p<3;p++)a(u,1,(M,y)=>{g[M*12+6+p]=y});for(let p=0;p<2;p++)a(u,1,(M,y)=>{x[M*12+9+p]=y});let m=u<65536?new Uint16Array(c.faces*3):new Uint32Array(c.faces*3);return a(c.faces*3,4,(p,M)=>{m[p]=M}),this.data=f,this.index=m,this}}});return{head:n,levels:l}}var Xr=new Map;function uu(i){return Xr.has(i)||Xr.set(i,fetch(i).then(async t=>{if(!t.ok)throw new Error(`${i}: ${t.status}`);let e=await t.blob(),[n]=new Uint8Array(await e.slice(0,1).arrayBuffer());return zx(await(n===31?new Response(e.stream().pipeThrough(new DecompressionStream("gzip"))):e).arrayBuffer())}).catch(t=>{throw Xr.delete(i),t})),Xr.get(i)}var fu=i=>String(i||"").split(",").flatMap(t=>{let[,e,n,s]=/^(\w+):([0-9a-f]{6})(?:\.(\w+))?$/.exec(t)||[],r=ll.zones.find(a=>a.id===e);return r?[[r,n,r.finishes.includes(s)?s:r.finishes[0]]]:[]});function $r(...i){let t={...cu},e=new Map;for(let n of i.flatMap(fu))e.set(n[0].id,n);for(let[n,s,r]of e.values()){let a=[0,2,4].map(l=>(parseInt(s.slice(l,l+2),16)/255)**2.2),{made:o}=ll.finishes[r];for(let[l,c]of[[n.stuff,!0],[n.beside,!1]])for(let[h,u]of Object.entries(l)){let f=t[h];if(!f)continue;let d=t[h]=[...a.map(g=>Math.min(1,g*u)),...f.slice(3)];if(c){for(let g=0;g<4;g++)d[3+g]=o[g]??f[3+g];if(o[1]===1)for(let g=0;g<3;g++)d[g]=Math.max(d[g],.012)}}}return t}var hl=(...i)=>`#${i.flatMap(fu).filter(([t])=>t.id==="body").at(-1)?.[1]||"0b0b0d"}`,qr=64,hu={lamp:14,beam:14,wink:0},cl=class{constructor(t){this.names=t,this.hue={value:new Float32Array(qr*4)},this.way={value:new Float32Array(qr*4)},this.solid=this.material({side:ye}),this.pane=this.material({side:ye,transparent:!0,depthWrite:!1})}material(t){let e=new Rr({clearcoat:1,clearcoatRoughness:.03,...t});return e.onBeforeCompile=n=>{n.uniforms.hue=this.hue,n.uniforms.way=this.way,n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute vec2 made; uniform vec4 hue[${qr}], way[${qr}]; varying vec4 vHue, vWay; varying float vOpen;`).replace("#include <begin_vertex>",`#include <begin_vertex>
int kind = int(made.y * 255. + .5); vHue = hue[kind]; vWay = way[kind]; vOpen = made.x;`),n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
varying vec4 vHue, vWay; varying float vOpen;`).replace("vec4 diffuseColor = vec4( diffuse, opacity );","vec4 diffuseColor = vec4(vHue.rgb, 1. - vHue.a);").replace("#include <roughnessmap_fragment>","float roughnessFactor = vWay.x;").replace("#include <metalnessmap_fragment>","float metalnessFactor = vWay.y;").replace("#include <emissivemap_fragment>","totalEmissiveRadiance = vHue.rgb * vWay.w;").replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
material.clearcoat = vWay.z;`).replace("#include <aomap_fragment>",`
float open_ = mix(.10, 1., vOpen); reflectedLight.indirectDiffuse *= open_;
float shine = saturate(pow(saturate(dot(geometry.normal, geometry.viewDir)) + open_, exp2(-16. * material.roughness - 1.)) - 1. + open_);
reflectedLight.indirectSpecular *= shine; clearcoatSpecular *= shine; reflectedLight.directDiffuse *= mix(.45, 1., vOpen);`).replace("#include <opaque_fragment>",t.transparent?`#include <opaque_fragment>
gl_FragColor.a = clamp(max(diffuseColor.a, max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b) * .8), 0., 1.);`:"#include <opaque_fragment>")},e.customProgramCacheKey=()=>t.transparent?"car-pane":"car-solid",e}wear(t,e=0){this.names.forEach((n,s)=>{let r=t[n]??t.matt;this.hue.value.set([r[0],r[1],r[2],r[6]],s*4),this.way.value.set([r[3],r[4],r[5],n in hu?hu[n]*e:r[7]],s*4)})}dispose(){this.solid.dispose(),this.pane.dispose()}},kx=new L,Ls=new Jt,Bx=new Jt,Vx=i=>{let t=Math.max(0,Math.min(1,((i??0)-.35)/.65));return t*t*(3-2*t)},Yr=class extends Zt{constructor({head:t,levels:e},n=$r(t.paint),s="near"){super(),this.head=t,this.levels=e,this.finish=new cl(t.stuff),this.wear(n),this.pieces=new Map,this.pose={},this.lift=0,this.turn=0,this.steer=0,this.frame=new Zt,this.frame.matrixAutoUpdate=!1,this.frame.matrix.set(-1,0,0,0,0,0,1,0,0,1,0,-t.long/2,0,0,0,1),this.add(this.frame),this.show(s)}wear(t=this.table,e=this.lit??0){Object.assign(this,{table:t,lit:e}),this.finish.wear(t,e)}show(t){let e=Math.max(0,this.levels.findIndex(c=>c.name===t)),n=this.levels[e].open();if(this.level===n)return;this.level=n;for(let c of this.pieces.values())c.forEach(h=>h.removeFromParent());this.pieces.clear(),this.geometry?.dispose();let s=this.geometry=new me,{box:r}=this.head,a=new ji(new Uint16Array(n.data),6),o=new ji(new Int8Array(n.data),12),l=new ji(new Uint8Array(n.data),12);s.setAttribute("position",new Ki(a,3,0,!0)),s.setAttribute("normal",new Ki(o,3,6,!0)),s.setAttribute("made",new Ki(l,2,9,!0)),s.setIndex(new Se(n.index,1)),this.unit=new Jt().makeScale(r[3]-r[0],r[4]-r[1],r[5]-r[2]).setPosition(r[0],r[1],r[2]);for(let[c,h,u,f]of n.parts){let d=this.head.groups[c],g=s.clone();g.setDrawRange(u*3,f*3);let x=this.head.spots?.[d]??(d in(this.head.arms??{})||d==="leg"||d==="leg2"?[[0,0,0]]:null);for(let[m,p]of(x??[null]).entries())for(let M of x?[1,-1]:[1]){let y=new Vt(g,h?this.finish.pane:this.finish.solid);y.matrixAutoUpdate=!1,y.frustumCulled=!1,y.renderOrder=h?2:0,y.userData={name:d,spot:p,side:M,front:m===0},this.frame.add(y),this.pieces.has(d)||this.pieces.set(d,[]),this.pieces.get(d).push(y)}}this.settle()}settle(){let{joints:t={},arms:e={}}=this.head;for(let[n,s]of this.pieces)for(let r of s){let{spot:a,side:o,front:l}=r.userData,c=r.matrix.identity(),h=this.head.rides?.[n]??n,u=t[h]??t[h.replace(/r$/,"")],f=(h==="gate"?Vx(this.pose.boot):this.pose[h]??u?.from??0)-(u?.from??0);if(a){if(c.makeScale(o,1,1).multiply(Ls.makeTranslation(a[0],a[1],a[2]-(this.lift||0))),n==="wheel"||n==="brake")l&&c.multiply(Ls.makeRotationZ(this.steer*o)),n==="wheel"&&c.multiply(Ls.makeRotationX(-this.turn));else if(e[n]){let{at:d,axis:g,reach:x}=e[n];c.makeScale(o,1,1),this.about(c,d,g,Math.asin(Math.max(-1,Math.min(1,this.lift/x))))}}else if(n==="axle")c.makeTranslation(0,0,-this.lift);else if(u&&f){let d=h.endsWith("r")&&!t[h];this.about(c,d?[-u.at[0],u.at[1],u.at[2]]:u.at,u.axis,u.degrees*f*Math.PI/180*(d?-1:1))}c.multiply(this.unit),r.matrixWorldNeedsUpdate=!0}}about(t,e,n,s){t.multiply(Ls.makeTranslation(...e)).multiply(Ls.makeRotationFromQuaternion(new dn().setFromAxisAngle(kx.set(...n),s))).multiply(Bx.makeTranslation(-e[0],-e[1],-e[2]))}dispose(){this.geometry?.dispose(),this.finish.dispose()}};var du={day:{walls:9417960,floor:6122066,lamps:5,sun:[16774370,2.6],shine:1},evening:{walls:3814736,floor:2893619,lamps:5.4,sun:[16757370,1.5],shine:.95},night:{walls:724246,floor:526605,lamps:5.4,sun:[9348863,.5],shine:.8}},Hx={vertexShader:"varying vec2 at; uniform vec2 size; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",fragmentShader:`
varying vec2 at; uniform vec2 size;
void main() {
  vec2 d = abs(at) - size + .35;
  float far = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
  gl_FragColor = vec4(0., 0., 0., .82 * smoothstep(.62, -.5, far));
}`},Gx=["door1","door1r","door2","door2r"],ul={doors:Gx,bonnet:["bonnet"],boot:["boot"],lamps:[]},Zr=class extends Zt{constructor(t,e){super(),Object.assign(this,{renderer:t,scene:e}),t.toneMapping=Yo,this.sun=new Cr,this.sun.position.set(4,7,5),this.add(this.sun),this.cars=[],this.open=new Set,this.halls=new Map}light(t){let e=du[t]||du.evening;if(!this.halls.has(e)){let n=new Ji,s=[];n.background=new Ct(e.walls);let r=(l,c,h,u)=>{let f=new Vt(new Ke(l,c),new fi({color:new Ct(u,u,u),side:2,toneMapped:!1}));f.position.set(...h),f.lookAt(0,.7,0),n.add(f),s.push(f)};r(4,9,[0,5,0],e.lamps),r(12,1.2,[7,1.9,0],e.lamps*1.3),r(12,1.2,[-7,1.9,0],e.lamps*1.3),r(6,1.6,[2.4,2.1,-9],e.lamps),r(6,1.6,[-1.5,2.3,9],e.lamps);let a=new Vt(new di(60,.1,60),new fi({color:e.floor,toneMapped:!1}));a.position.y=-.6,n.add(a),s.push(a);let o=new Zi(this.renderer);this.halls.set(e,o.fromScene(n,.02)),o.dispose();for(let l of s)l.geometry.dispose(),l.material.dispose()}this.scene.environment=this.halls.get(e).texture,this.sun.color.set(e.sun[0]),this.sun.intensity=e.sun[1],this.renderer.toneMappingExposure=e.shine}async put(t){let e=t.map(s=>s.file).join(" "),n=await Promise.all(t.map(s=>uu(s.file)));if(this.key!==e){this.key=e,this.clear(),this.add(this.sun);for(let s of this.cars)s.dispose(),s.userData.shade.geometry.dispose(),s.userData.shade.material.dispose();this.cars=n.map(s=>new Yr(s,void 0,t.length>2?"street":"near")),this.cars.forEach((s,r)=>{let[a,o,,l,c]=s.head.box,h=[(l-a)/2,(c-o)/2],u=s.userData.shade=new Vt(new Ke(h[0]*2+1.4,h[1]*2+1.4),new le({...Hx,uniforms:{size:{value:new Ht(...h)}},transparent:!0,depthWrite:!1}));u.rotation.x=-Math.PI/2,u.position.y=.012,u.renderOrder=-1,s.rotation.y=Math.PI;let f=new Zt;f.position.set((r-(this.cars.length-1)/2)*3.1,0,-Math.abs(r-(this.cars.length-1)/2)*.5),f.add(u,s),this.add(f)}),this.open.clear(),this.lit=0}this.cars.forEach((s,r)=>s.wear($r(s.head.paint,t[r].paint))),this.moving=!0}paint(t){for(let e of this.cars)e.wear($r(e.head.paint,t))}get moves(){return Object.keys(ul).filter(t=>t==="lamps"||this.cars.some(e=>ul[t].some(n=>e.head.joints?.[n])))}toggle(t,e=!this.open.has(t)){return this.open[e?"add":"delete"](t),this.moving=!0,e}move(t){if(!this.moving)return!1;let e=0,n=Math.min(1,t*5),s=this.open.has("lamps")?1:0;this.lit+=(s-this.lit)*n,e=Math.abs(s-this.lit);for(let r of this.cars){for(let[a,o]of Object.entries(ul))for(let l of o){let c=this.open.has(a)?1:0,h=r.pose[l]??0;r.pose[l]=Math.abs(c-h)<.002?c:h+(c-h)*n,e=Math.max(e,Math.abs(c-r.pose[l]))}r.settle(),r.lit!==this.lit&&r.wear(r.table,this.lit)}return e<.002&&(this.moving=!1),this.moving}get half(){return 2.25+this.cars.length*.9}dispose(){for(let t of this.cars)t.dispose();for(let t of this.halls.values())t.dispose()}};var _i=(i,t=0)=>Math.floor(i/(K()*.8+.2))+t;function ke(i,t,e,n=0,s=0,r=0){let a=n+Xt()*.4,o=s+Xt()*.4,l=r+Xt()*.4,c=(K()+K()+1)*.15,h=Math.hypot(a,o,l)||1;return a=a/h*c*.4,o=o/h*c*.4+.1,l=l/h*c*.4,{x:i,y:t,z:e,px:i,py:t,pz:e,vx:a,vy:o,vz:l,size:.1*(K()*.5+.5)*2,age:0,life:20,gravity:0,friction:.98,c:16777215,a:1,frame:0,solid:!0,roll:0,proll:0}}var Mi=(i,t)=>{i.vx*=t,i.vy*=t,i.vz*=t},bi=(i,t,e,n)=>{i.vx=t,i.vy=e,i.vz=n},Us=(i,t)=>i.size*Rt(t*32,0,1),vi=i=>i.size;function Jr(i,t,e,n,s,r,a=1){let o=ke(i+(K()-K())*.05,t+(K()-K())*.05,e+(K()-K())*.05);return bi(o,o.vx*.01+n,o.vy*.01+s,o.vz*.01+r),o.friction=.96,o.solid=!1,o.life=_i(8,4),o.size*=a,o.bright=!0,o.grow=(l,c)=>l.size*(1-c*c*.5),o}function pu(i,t,e,n,s,r,a,o,l){let c=ke(i,t,e);return bi(c,n,s,r),Object.assign(c,{gravity:a,friction:o,bright:!0,aged:!0,life:60+Math.floor(K()*12),grow:vi}),c.size*=.75,c.after=h=>{h.age<=h.life/2||(h.a=1-(h.age-h.life/2)/h.life,l!=null&&(h.c=Me(h.c,l,.2)))},c}var jr={flame:(i,t,e,n,s,r)=>Jr(i,t,e,n,s,r),small_flame:(i,t,e,n,s,r)=>Jr(i,t,e,n,s,r,.5),soul_fire_flame:(i,t,e,n,s,r)=>Jr(i,t,e,n,s,r),sculk_soul(i,t,e,n,s,r){let a=Jr(i,t,e,n,s,r,1.5);return a.aged=!0,a.grow=vi,a},snowflake(i,t,e,n,s,r){let a=ke(i,t,e);return bi(a,n+Xt()*.05,s+Xt()*.05,r+Xt()*.05),Object.assign(a,{gravity:.225,friction:1,size:.1*(K()*K()+1),life:_i(16,2),aged:!0,c:Ge(.923,.964,.999),grow:vi}),a.after=o=>{o.vx*=.95,o.vy*=.9,o.vz*=.95},a},portal(i,t,e,n,s,r){let a=ke(i,t,e),o=K()*.6+.4;return Object.assign(a,{size:.1*(K()*.2+.5),c:Ge(o*.9,o*.3,o),life:Math.floor(K()*10)+40,frame:Math.floor(K()*8),bright:!0,grow:(l,c)=>l.size*(1-(1-c)**2)}),a.path=(l,c)=>{let h=c/l.life,u=1-(-h+h*h*2);return[i+n*u,t+s*u+(1-h),e+r*u]},a},reverse_portal(i,t,e,n,s,r){let a=ke(i,t,e),o=K()*.6+.4;return Object.assign(a,{size:.15*(K()*.2+.5),c:Ge(o*.9,o*.3,o),life:Math.floor(K()*2)+60,frame:Math.floor(K()*8),bright:!0,grow:(l,c)=>l.size*(1-c/1.5)}),a.step=l=>{let c=l.age/l.life;l.x+=n*c,l.y+=s*c,l.z+=r*c},a},end_rod:(i,t,e,n,s,r)=>pu(i,t,e,n,s,r,.0125,.91,15916745),totem_of_undying(i,t,e,n,s,r){let a=pu(i,t,e,n,s,r,1.25,.6,null);return a.c=Math.floor(K()*4)===0?Ge(.6+K()*.2,.6+K()*.3,K()*.2):Ge(.1+K()*.2,.4+K()*.3,K()*.2),a},electric_spark(i,t,e,n,s,r){let a=ke(i,t,e);return bi(a,n*.25,s*.25,r*.25),Object.assign(a,{friction:.96,size:a.size*.75,life:2+Math.floor(K()*2),c:Ge(1,.9,1),bright:!0,grow:Us}),a},enchant(i,t,e,n,s,r){let a=ke(i,t,e),o=K()*.6+.4;return Object.assign(a,{size:.1*(K()*.5+.2),c:Ge(.9*o,.9*o,o),life:Math.floor(K()*10)+30,frame:Math.floor(K()*26),bright:!0,grow:vi}),a.path=(l,c)=>{let h=1-c/l.life,u=(1-h)**4;return[i+n*h,t+s*h-u*1.2,e+r*h]},a},heart(i,t,e){let n=ke(i,t,e);return Mi(n,.01),Object.assign(n,{vy:n.vy+.1,friction:.86,size:n.size*1.5,life:16,solid:!1,grow:Us}),n},note(i,t,e,n){let s=ke(i,t,e),r=a=>Math.max(0,Math.sin((n+a)*Ut)*.65+.35);return Mi(s,.01),Object.assign(s,{vy:s.vy+.2,friction:.66,size:s.size*1.5,life:6,c:Ge(r(0),r(1/3),r(2/3)),grow:Us}),s},lava(i,t,e){let n=ke(i,t,e);return Mi(n,.8),Object.assign(n,{vy:K()*.4+.05,gravity:.75,friction:.999,size:n.size*(K()*2+.2),life:_i(16),bright:!0,grow:(s,r)=>s.size*(1-r*r)}),n.after=(s,r)=>{K()>s.age/s.life&&r.add(jr.smoke(s.x,s.y,s.z,s.vx,s.vy,s.vz),"smoke")},n},dust(i,t,e,n,s,r,a,o){let l=ke(i,t,e,n,s,r),c=K()*.4+.6,h=u=>(K()*.2+.8)*(a>>u&255)/255*c;return Mi(l,.1),Object.assign(l,{friction:.96,size:l.size*.75*o,life:Math.max(1,Math.floor(_i(8)*o)),aged:!0,c:Ge(h(16),h(8),h(0)),grow:Us}),l},poof(i,t,e,n,s,r){let a=ke(i,t,e),o=K()*.3+.7;return bi(a,n+Xt()*.05,s+Xt()*.05,r+Xt()*.05),Object.assign(a,{gravity:-.1,friction:.9,c:Ge(o,o,o),size:.1*(K()*K()*6+1),life:_i(16,2),aged:!0,grow:vi}),a},smoke(i,t,e,n,s,r){let a=ke(i,t,e),o=K()*.3;return bi(a,a.vx*.1+n,a.vy*.1+s,a.vz*.1+r),Object.assign(a,{gravity:-.1,friction:.96,c:Ge(o,o,o),size:a.size*.75,life:Math.max(1,_i(8)),aged:!0,grow:Us}),a},happy_villager(i,t,e){let n=ke(i,t,e);return Mi(n,.02),Object.assign(n,{friction:.99,size:n.size*(K()*.6+.5),life:_i(20),solid:!1,grow:vi}),n},cherry_leaves(i,t,e){let n=ke(i,t,e),s=K()*Ut/6,r=Math.cos(s)*2,a=Math.sin(s)*2,o=Xt()*Ut/12,l=Xt()*Ut/72;return bi(n,0,0,0),Object.assign(n,{friction:1,life:300,size:K()<.5?.05:.075,frame:Math.floor(K()*12),grow:vi,brief:!0,roll:K()*Ut}),n.after=c=>{let h=Math.min(c.age/300,1)**1.25;c.vx+=r*h*.0025,c.vz+=a*h*.0025,c.vy-=.25*1.2*.0025,o+=l/20,c.proll=c.roll,c.roll+=o/20},n}},Wx={sculk_soul:11,snowflake:8,end_rod:8,totem_of_undying:8,dust:8,poof:8,smoke:8},Xx=[.86,.78,.7,.66,1,.5],Qr=class{look(t,e,n){this.eye=t,this.right=e,this.up=n}board(t,e,n,s,r,a,o,l,c,h){let u=Math.cos(o),f=Math.sin(o),[d,g,x]=this.right,[m,p,M]=this.up,y=(d*u+m*f)*r,b=(g*u+p*f)*r,w=(x*u+M*f)*r,R=(m*u-d*f)*a,A=(p*u-g*f)*a,P=(M*u-x*f)*a,[_,S,Y,J]=h||[0,0,1,1];t.quad([e-y+R,n-b+A,s-w+P,e+y+R,n+b+A,s+w+P,e+y-R,n+b-A,s+w-P,e-y-R,n-b-A,s-w-P],l,c,_,S,_+Y,S+J)}flat(t,e,n,s,r,a,o){t.quad([e-r,n,s-r,e+r,n,s-r,e+r,n,s+r,e-r,n,s+r],a,o)}box(t,e,n,s,r,a,o,l,c,h,u){let f=[];for(let d=0;d<8;d++){let g=d&1?r:-r,x=d&2?a:-a,m=d&4?o:-o;f.push([e+l[0]*g+l[1]*x+l[2]*m,n+l[3]*g+l[4]*x+l[5]*m,s+l[6]*g+l[7]*x+l[8]*m])}[[4,5,7,6],[1,0,2,3],[5,1,3,7],[0,4,6,2],[6,7,3,2],[0,1,5,4]].forEach((d,g)=>{t.quad([...f[d[0]],...f[d[1]],...f[d[2]],...f[d[3]]],u?Me(0,c,Xx[g]):c,h)})}line(t,e,n,s,r){let a,o;e.forEach((l,c)=>{let h=e[Math.max(0,c-1)],u=e[Math.min(e.length-1,c+1)],f=u[0]-h[0],d=u[1]-h[1],g=u[2]-h[2],x=l[0]-this.eye[0],m=l[1]-this.eye[1],p=l[2]-this.eye[2],M=d*p-g*m,y=g*x-f*p,b=f*m-d*x,w=Math.hypot(M,y,b)||1;M*=n/w,y*=n/w,b*=n/w;let R=[l[0]-M,l[1]-y,l[2]-b],A=[l[0]+M,l[1]+y,l[2]+b];a&&t.quad([...a,...o,...A,...R],s,r),a=R,o=A})}strip(t,e,n,s,r,a){let o=n[0]-e[0],l=n[1]-e[1],c=n[2]-e[2],h=e[0]-this.eye[0],u=e[1]-this.eye[1],f=e[2]-this.eye[2],d=l*f-c*u,g=c*h-o*f,x=o*u-l*h,m=Math.hypot(d,g,x);m<1e-6||(d*=s/m,g*=s/m,x*=s/m,t.quad([e[0]-d,e[1]-g,e[2]-x,e[0]+d,e[1]+g,e[2]+x,n[0]+d,n[1]+g,n[2]+x,n[0]-d,n[1]-g,n[2]-x],r,a))}};function na(i,t){let[e,n,s]=i,r=Math.cos(t),a=Math.sin(t),o=1-r;return[o*e*e+r,o*e*n-a*s,o*e*s+a*n,o*e*n+a*s,o*n*n+r,o*n*s-a*e,o*e*s-a*n,o*n*s+a*e,o*s*s+r]}var qx=i=>{let t=Math.cos(i),e=Math.sin(i);return[t,0,e,0,1,0,-e,0,t]},Kr=(i,t)=>[tt(t,i.px,i.x),tt(t,i.py,i.y),tt(t,i.pz,i.z)];function dl(i,t,e,n){if(i==="own")return n;if(i==="rainbow")return Ps(e*.4+t*.8,.85,1);if(i.startsWith("wave:"))return Wr(i.slice(5).split(",").map(He),t*.9-e*.3);let[s,r]=i.split(">");return Me(ge(s,n),ge(r||s,n),t)}function ta(i,t,e,n=0){let s=tt(t,1.15,-1.25),r=.62,a=Math.cos(s)*e,o=Math.sin(s)*e,l=Math.sin(i.yaw),c=Math.cos(i.yaw),h=Math.cos(r)*o;return[i.x-l*a-c*h,i.y+n+Math.sin(r)*o,i.z+c*a-l*h]}var fl={mote(i,t,e,n,s,r){let a=Math.min(1,r*5)*(1-r*r)*i.a;i.blink&&(a*=.2+.8*Math.max(0,Math.sin(s*.2+i.phase)));let[o,l,c]=Kr(i,n),h=i.kind==="spark",u=h?s*.08+i.phase:0;t.board(e.colour(h?"spark":"glow"),o,l,c,i.size,i.size,u,Me(16777215,i.c,h?.35:.65),a),t.board(e.light("glow"),o,l,c,i.size*3.5,i.size*3.5,u,i.c,a*e.bloom)},art(i,t,e,n,s,r){let a=Math.min(1,r*6)*(1-r**4)*i.a,[o,l,c]=Kr(i,n),h=e.kit.sprite(i.art),u=i.size*(i.flap?.3+.7*Math.abs(Math.cos(s*i.flap)):1),f=i.roll0+i.spin*s;t.board(e.colour("sprites"),o,l,c,u,i.size,f,i.dim?Me(0,i.c,e.day):i.c,a,h),i.glow&&(t.board(e.light("sprites"),o,l,c,u,i.size,f,i.c,a*i.glow*e.bloom,h),t.board(e.light("glow"),o,l,c,i.size*2.6,i.size*2.6,0,i.c,a*i.glow*.5*e.bloom))},shard(i,t,e,n,s,r){let a=(1-r*r)*.9,o=i.size*(1-.55*r),l=na(i.axis,i.spin*s),[c,h,u]=Kr(i,n);t.box(e.colour("white"),c,h,u,o,o,o,l,i.c,a*.85),t.box(e.light("white"),c,h,u,o,o,o,l,i.c,a*e.bloom)},ring(i,t,e,n,s,r){let a=i.from+(i.to-i.from)*(1-(1-r)**2),o=(1-r)*.95;t.flat(e.colour("ring"),i.x,i.y,i.z,a,i.c,o*.8),t.flat(e.light("ring"),i.x,i.y,i.z,a,i.c,o*e.bloom)},seal(i,t,e,n,s,r){let a=Math.min(1,r*6)*(1-r**3)*.95,o=i.from+(i.size-i.from)*(1-(1-Math.min(1,r*3))**3),l=i.spin*s+Math.PI/4,c=o*Math.SQRT2,h=[0,1,2,3].flatMap(u=>[i.x+Math.cos(l+u*Math.PI/2)*c,i.y,i.z+Math.sin(l+u*Math.PI/2)*c]);e.colour(`${i.pic}.png`).quad(h,i.c,a*.85),e.light(`${i.pic}.png`).quad(h,i.c,a*e.bloom)},slash(i,t,e,n,s,r){let a=Math.min(1,s/3.2),o=1-Rt((r-.2)/.8,0,1)**1.4,l=18,c=i.lines||1,h=e.colour("ribbon"),u=e.light("ribbon");for(let f=0;f<c;f++){let d=(f-(c-1)/2)*.26,g=null,x=null,m=0,p=0;for(let M=0;M<=l;M++){let y=M/l,b=y*a,w=i.width*Math.sin(Math.PI*Math.min(1,y*.92+.04))**.7,R=ta(i,b,i.radius-w,d),A=ta(i,b,i.radius,d),P=dl(i.paint,b,s/20,i.c),_=y**.8*o;if(g){let S=[...g,...x,...A,...R];h.quad(S,m,p*.9,0,0,1,1,P,_*.9),u.quad(S,m,p*.7*e.bloom,0,0,1,1,P,_*.7*e.bloom)}g=R,x=A,m=P,p=_}}},bolt(i,t,e,n,s,r){let a=(1-r*r)*(i.age%3===1?.45:1),o=Me(16777215,i.c,.15);t.line(e.colour("ribbon"),i.points,.06*i.size,o,a),t.line(e.light("ribbon"),i.points,.42*i.size,i.c,a*e.bloom)},beam(i,t,e,n,s,r){let a=1-(1-Math.min(1,s/9))**3,o=Math.min(1,(i.life-s)/14),l=[i.x,i.y+i.top*a,i.z],c=[i.x,i.y,i.z];t.strip(e.colour("ribbon"),c,l,i.size,i.c,o*.4),t.strip(e.colour("ribbon"),c,l,i.size*.4,16777215,o*.5),t.strip(e.light("ribbon"),c,l,i.size*1.5,i.c,o*.8*e.bloom)},hole(i,t,e,n,s){let r=Math.min(1,s/12)*Rt((i.life-s)/5,0,1),a=i.size*(1-(1-r)**2)*(1+.05*Math.sin(s*.7)),o=(l,c,h,u)=>{let f=Math.cos(s*.25),d=Math.sin(s*.25),g=[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([x,m])=>{let p=(x*f-m*d)*c,M=(x*d+m*f)*c;return[i.x+p,i.y+p*.25+M*.18,i.z+M]});l.quad(g,h,u)};o(e.light("ring"),a*2,11561983,r*.9*e.bloom),o(e.light("ring"),a*1.6,6217983,r*.6*e.bloom),o(e.colour("ring"),a*2,13081599,r*.7),t.board(e.sheet("disc"),i.x,i.y,i.z,a,a,0,328456,r),t.board(e.light("ring"),i.x,i.y,i.z,a*1.22,a*1.22,0,16771583,r*e.bloom)},grave(i,t,e,n,s){let r=s<14?s/14:s>i.life-26?Math.max(0,(i.life-s)/26):1;r=1-(1-r)**2;let a=qx(i.yaw),o=i.y-(1-r)*1.05;for(let[l,c,h,u,f,d,g]of e.kit.looks.shapes.grave)t.box(e.sheet("white"),i.x+a[0]*l+a[2]*h,o+c,i.z+a[6]*l+a[8]*h,u,f,d,a,Me(0,He(g),e.day),1,!0);t.board(e.light("glow"),i.x+a[2]*.02,o+.62,i.z+a[8]*.02,.5,.5,0,i.c,(.35+.15*Math.sin(s*.15))*r*e.bloom)},ice(i,t,e,n,s){let r=1-(1-Math.min(1,s/5))**2,a=2*r,o=e.ice(),l=.5;for(let c=0;c<Math.ceil(a);c++){let h=i.y+c,u=i.y+Math.min(a,c+1),f=1-(u-h);for(let[d,g,x,m,p]of[[-l,l,l,l,.8],[l,-l,-l,-l,.8],[l,l,l,-l,.6],[-l,-l,-l,l,.6]])o.quad([i.x+d,u,i.z+g,i.x+x,u,i.z+m,i.x+x,h,i.z+m,i.x+d,h,i.z+g],Me(0,16777215,p*e.day),.8,0,f,1,1)}o.quad([i.x-l,i.y+a,i.z-l,i.x+l,i.y+a,i.z-l,i.x+l,i.y+a,i.z+l,i.x-l,i.y+a,i.z+l],Me(0,16777215,e.day),.8)}};fl.spark=fl.mote;var Yx=900,ea=class{constructor(t){this.kit=t,this.list=[],this.ground=0}add(t,e){return this.list.length>=Yx&&this.list.shift(),t.id=e,this.list.push(t),t}clear(){this.list.length=0}tick(){let t=this.list,e=t.length,n=0;for(let s=0;s<e;s++){let r=t[s];this.step(r)&&(t[n++]=r)}for(let s=e;s<t.length;s++)t[n++]=t[s];t.length=n}step(t){if(++t.age>=t.life)return!1;if(t.fixed)return!0;if(t.px=t.x,t.py=t.y,t.pz=t.z,t.kind)return this.fly(t);if(t.path)return!0;if(t.step)return t.step(t),!0;t.vy-=.04*t.gravity,t.x+=t.vx,t.y+=t.vy,t.z+=t.vz;let e=t.solid&&this.ground!=null&&t.y<=this.ground+.01;if(e){if(t.brief)return!1;t.y=this.ground+.01,t.vy=0}return Mi(t,t.friction),e&&(t.vx*=.7,t.vz*=.7),t.after?.(t,this),!0}fly(t){if(t.kind==="shard")return t.x+=t.vx,t.y+=t.vy,t.z+=t.vz,t.vx*=.9,t.vy=t.vy*.9-t.gravity,t.vz*=.9,!0;if(t.wander&&(t.wx=t.wx*.94+Xt()*t.wander,t.wy=t.wy*.94+Xt()*t.wander*.67,t.wz=t.wz*.94+Xt()*t.wander),t.drag!==1&&Mi(t,t.drag),t.vy-=t.gravity,t.x+=t.vx+t.wx,t.y+=t.vy+t.wy,t.z+=t.vz+t.wz,t.swirl){let e=Math.cos(t.swirl),n=Math.sin(t.swirl),s=t.x-t.cx,r=t.z-t.cz,a=t.vx,o=t.vz;t.x=t.cx+s*e-r*n,t.z=t.cz+s*n+r*e,t.vx=a*e-o*n,t.vz=a*n+o*e}return!(this.ground!=null&&t.kind==="art"&&t.y<this.ground+t.size*.5&&t.vy<0&&(t.y=this.ground+t.size*.5,t.vx*=.6,t.vz*=.6,t.vy=0,t.spin*=.6,t.art==="drop"))}draw(t,e,n){let{bloom:s}=e;for(let r of this.list){let a=r.age+n,o=a/r.life;if(o>=1)continue;if(r.kind){e.bloom=s*(r.shine??1),fl[r.kind](r,t,e,n,a,o),e.bloom=s;continue}let l,c,h;r.path?[l,c,h]=r.path(r,a):[l,c,h]=Kr(r,n);let u=Wx[r.id],f=r.aged?Math.floor(r.age*(u-1)/r.life):r.frame,d=r.grow(r,o);t.board(e.sheet("particles"),l,c,h,d,d,tt(n,r.proll,r.roll),r.bright?r.c:Me(0,r.c,e.day),r.a,this.kit.particle(r.id,f))}}spawn(t,e,n){let s=this.born(t,e,n),{size:r=1,glow:a=1}=e;return s.shine=a,r!==1&&s.kind!=="grave"&&s.kind!=="ice"&&(s.size&&(s.size*=r),s.to?(s.from*=r,s.to*=r):s.kind==="seal"&&(s.from*=r)),s}born(t,e,n){let s=Array.isArray(t.p)?t.p[Math.floor(K()*t.p.length)]:t.p,[r,a,o]=t.velocity||[0,0,0],[l,c,h]=t.spread||[0,0,0],u=r+Xt()*l,f=a+Xt()*c,d=o+Xt()*h;if(t.out&&(u+=Math.cos(n.a)*t.out,d+=Math.sin(n.a)*t.out),t.ahead&&(u-=Math.sin(e.yaw)*t.ahead,d+=Math.cos(e.yaw)*t.ahead),jr[s]){let x=typeof t.size=="number"?t.size:1;return this.add(s==="dust"?jr.dust(n.x,n.y,n.z,u,f,d,ge(t.color,e.own),x):jr[s](n.x,n.y,n.z,u,f,d),s)}if(s==="shard")return this.shard(t,e,n);if(s==="arc")return this.arc(t,e,n);if(s==="bolt")return this.bolt(t,e,n);let g={kind:s,x:n.x,y:n.y,z:n.z,px:n.x,py:n.y,pz:n.z,age:0,life:Math.round(rs(t.life??20)),c:ge(t.color,e.own),a:t.alpha??1};if(s==="ring")Object.assign(g,{fixed:!0,from:t.from,to:t.to});else if(s==="seal")Object.assign(g,{fixed:!0,from:t.from,size:t.size,spin:t.spin||0,pic:t.pic});else if(s==="beam")Object.assign(g,{fixed:!0,top:t.top,size:t.size});else if(s==="hole"||s==="ice")Object.assign(g,{fixed:!0,size:t.size});else if(s==="grave")Object.assign(g,{fixed:!0,yaw:-e.yaw});else{if(t.burst){let[x,m,p]=mu(),M=t.burst*(t.even?.92+K()*.16:.4+K()*.6);u+=x*M,f+=m*M,d+=p*M}Object.assign(g,{vx:u,vy:f,vz:d,wx:0,wy:0,wz:0,wander:t.wander||0,drag:t.drag??1,gravity:t.gravity||0,phase:K()*Ut,size:Array.isArray(t.size)?rs(t.size):(t.size??.05)*(.75+K()*.5),blink:!!t.blink,swirl:t.swirl||0,cx:e.x,cz:e.z}),s==="art"&&Object.assign(g,{art:t.art,glow:t.glow||0,dim:!t.glow,flap:t.flap||0,spin:(t.spin||0)*(K()<.5?-1:1),roll0:t.spin?K()*Ut:0,a:t.alpha??1})}return this.add(g)}shard(t,e,n){let[s,r,a]=mu(),o=t.speed*(.4+K()*.6),l=Math.max(1,Math.floor(t.life/2)),c=[Xt(),Xt(),Xt()],h=Math.hypot(...c)||1;return this.add({kind:"shard",x:n.x,y:n.y,z:n.z,px:n.x,py:n.y,pz:n.z,vx:s*o,vy:r*o*.6+(t.up||0),vz:a*o,gravity:t.gravity||0,size:t.size*(.6+K()*.8),age:0,life:t.life+Math.floor(K()*l),c:ge(t.color,e.own),spin:Xt()*.3,axis:c.map(u=>u/h)})}arc(t,e,n){let s=rs(t.radius||[.42,.62]),r=K()*Ut,a=.6+K()*.9,o=e.y+.15+(t.height?t.height[0]*e.h:0),l=t.height?(t.height[1]-t.height[0])*e.h:e.h-.3,c=o+K()*l,h=o+K()*l,u=[],f=n.cx,d=n.cz;for(let g=0;g<=6;g++){let x=g/6,m=r+a*x,p=g===0||g===6?0:.07;u.push([f+Math.cos(m)*s+Xt()*p,tt(x,c,h)+Xt()*p,d+Math.sin(m)*s+Xt()*p])}return this.add({kind:"bolt",fixed:!0,points:u,age:0,life:Math.round(rs(t.life)),size:t.size,c:ge(t.color,e.own)})}bolt(t,e,n){let s=t.lean??.3,r=n.x+Xt()*s,a=n.z+Xt()*s,o=16,l=[],c=Math.min(.35,t.top*.06);for(let h=0;h<=o;h++){let u=h/o,f=h===0||h===o?0:c;l.push([tt(u,r,n.x)+Xt()*f,tt(u,n.y+t.top,n.y+.05),tt(u,a,n.z)+Xt()*f])}return this.add({kind:"bolt",fixed:!0,points:l,age:0,life:Math.round(rs(t.life)),size:t.size,c:ge(t.color,e.own)})}};function mu(){let i=K()*Ut,t=Xt(),e=Math.sqrt(1-t*t);return[e*Math.cos(i),t,e*Math.sin(i)]}var $x={crown:[.28,.33],ground:[0,0],point:[0,0]};function gu(i,t,e,n){let[s,r]=i.radius||$x[i.at]||[.45,.7],[a,o]=i.height||(i.at==="point"||i.at==="ground"||i.at==="circle"?[0,0]:[0,1]),l=(i.lift||0)+(i.climb||0)*t.t,c=s+K()*(r-s),h=a+K()*(o-a),u={cx:t.x+(i.shift?.[0]||0)-Math.sin(t.yaw)*(i.front||0),cz:t.z+(i.shift?.[1]||0)+Math.cos(t.yaw)*(i.front||0),a:K()*Ut,x:0,y:t.y+h*t.h+l,z:0},f=(d,g)=>{u.a=d,u.x=u.cx+Math.cos(d)*g,u.z=u.cz+Math.sin(d)*g};switch(i.at){case"orbit":{let d=t.clock*(i.speed||0)+(i.phase||0)*Ut+e*Ut/n+K()*(i.jitter||0);f(d,c),u.y+=Math.sin(d)*c*(i.tilt||0);break}case"helix":{f(t.clock*i.speed+e*Ut/n,c),u.y=t.y+l+t.clock*i.rise%1*t.h;break}case"circle":f(e*Ut/n,c);break;case"box":u.x=u.cx+Xt()*t.w/2,u.z=u.cz+Xt()*t.w/2;break;case"point":case"ground":f(u.a,c);break;case"wing":case"crown":case"face":case"hand":case"blade":case"slash":{let d=t.part?.(i.at,c,u.a);if(!d)return null;u.x=d[0],u.y=d[1]+l,u.z=d[2];break}default:f(u.a,c)}return u}function Ds(i,t,e,n=null){if(t.steady||e.t<(t.after||0)||t.every&&(e.clock-(t.after||0))%t.every||t.chance!=null&&K()>=t.chance||t.one&&K()*t.one>=1)return;let s=t.count||1;for(let r=0;r<s;r++){let a=n?{x:n[0],y:n[1]+(t.lift||0),z:n[2],cx:n[0],cz:n[2],a:K()*Ut}:gu(t,e,r,s);a&&i.spawn(t,e,a)}}function xu(i,t,e){for(let n of t){if(!n.p)continue;let s=e.t-(n.after||0);if(s<0||s>=(n.for||1)||n.for&&n.every&&s%n.every)continue;let r=n.count>1?Math.max(1,Math.round(n.count*(e.amount??1))):1;for(let a=0;a<r;a++){let o=gu({...n,climb:0,lift:(n.lift||0)+(n.climb||0)*s},e,a,r);o&&i.spawn(n,e,o)}}}var Zx=-.62,ia=.58,yu=.66,ra={day:{day:1,bloom:.35,floor:[1,1,1]},dawn:{day:.97,bloom:.6,floor:[.72,.66,.82]},evening:{day:.94,bloom:.85,floor:[.6,.54,.74]},night:{day:.8,bloom:1,floor:[.47,.4,.55]}},We={mcdev:{title:"mcDev",floor:"planks",stand:"quartz",hours:{day:{},night:{}}},lake:{title:"\u0423 \u043E\u0437\u0435\u0440\u0430",floor:"grass",land:"lake",hours:{day:{face:212,above:8037887,haze:12244223},evening:{face:84,above:4676487,haze:5923976,glow:13198912,at:68},night:{face:150,above:131588,haze:1051413}}},cherry:{title:"\u0412\u0438\u0448\u043D\u0451\u0432\u0430\u044F \u0440\u043E\u0449\u0430",floor:"grass",land:"lake",hours:{day:{face:304,above:8037887,haze:11323902,floor:[1.04,.9,1.02]},evening:{face:98,above:4676487,haze:5923976,glow:13198912,at:90,floor:[.54,.47,.76]},night:{face:318,above:131588,haze:789268,floor:[.29,.25,.45]}}},winter:{title:"\u0417\u0438\u043C\u043D\u044F\u044F \u0434\u0435\u0440\u0435\u0432\u043D\u044F",floor:"snow",land:"winter",hours:{day:{face:246,above:8890623,haze:11980794,floor:[.98,.98,.98]},evening:{face:104,above:5005201,haze:6912405,glow:13198911,at:92,floor:[.446,.449,.68]},night:{face:246,above:65795,haze:658196,floor:[.28,.28,.49]}}},nether:{title:"\u041D\u0435\u0437\u0435\u0440",floor:"nylium",hours:{night:{face:285,above:2166297,haze:2035740,floor:[.5,.37,.33]}}},end:{title:"\u041A\u0440\u0430\u0439",floor:"end",hours:{night:{face:95,above:1183e3,haze:1183e3,floor:[.68,.75,.69]}}}},Os=["day","evening","night"],pl=(i,t)=>({...ra[t]||ra.evening,...We[i]?.hours[t]?.floor&&{floor:We[i].hours[t].floor}});function vu(i,t){let{hours:e}=We[i]||We.lake;return e[t]?t:[...Os].sort((n,s)=>Math.abs(Os.indexOf(n)-Os.indexOf(t))-Math.abs(Os.indexOf(s)-Os.indexOf(t))).find(n=>e[n])}var Jx=`
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); }`,_u=`
varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,Mu=`
uniform vec3 haze, glow; uniform float sun, turn;
vec3 edge(vec2 d) {
  float round = (atan(-d.x, d.y) / 6.2831853 + turn - sun) * 6.2831853;
  return mix(haze, glow, pow(.5 + .5 * cos(round), 3.));
}`,jx=`${Mu}
uniform sampler2D map; uniform vec3 above; uniform float air, there, look, lift; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float high = d.y / max(length(d.xz), .0001), round = atan(-d.x, d.z) / 6.2831853 - look;
  vec3 open = mix(edge(d.xz), above, smoothstep(-.02, .5, high));
  high = high / ${yu} + lift;
  // Below its edge the picture turns back, so that the ground never smears.
  float down = (${ia} - high) / ${(ia-Zx).toFixed(2)};
  vec2 at = vec2((round - floor(round + .5)) / ${yu} + look + turn, clamp(down > .998 ? 1.996 - down : down, .002, .998));
  vec3 c = mix(texture2D(map, at).rgb, above, smoothstep(${(ia-.1).toFixed(2)}, ${(ia+.12).toFixed(2)}, high));
  gl_FragColor = vec4(mix(open, c, there * (1. - air)), 1.);
}`,Kx=`${Mu}
uniform sampler2D map; uniform vec3 light, eye; uniform float there; varying vec3 vAt;
void main() {
  vec2 d = vAt.xz - eye.xz;
  float far = length(d);
  gl_FragColor = vec4(mix(edge(d / max(far, .001)), texture2D(map, vAt.xz / 256.).rgb * light, there * smoothstep(420., 70., far)), 1.);
}`,Qx=`
uniform sampler2D map; uniform vec3 eye, tone; varying vec3 vAt;
void main() {
  float a = texture2D(map, vAt.xz / 3072.).a;
  gl_FragColor = vec4(tone, a * .7 * smoothstep(620., 160., distance(vAt.xz, eye.xz)));
}`,sa=(i,t)=>i.set((t>>16&255)/255,(t>>8&255)/255,(t&255)/255),aa=class{constructor(t,e){Object.assign(this,{kit:t,soft:e}),this.edge={haze:{value:new L},glow:{value:new L},sun:{value:0},turn:{value:0}};let n=(s,r,a,o,l,c)=>{let h=new Vt(s,new le({vertexShader:r,fragmentShader:a,uniforms:o,depthWrite:!1,depthTest:!1,blending:gi,blendSrcAlpha:$n,blendDstAlpha:ts,...c}));return h.frustumCulled=!1,h.renderOrder=l,h};this.sky=n(new Tr(50,48,24),Jx,jx,{...this.edge,map:{value:null},above:{value:new L},air:{value:0},there:{value:0},look:{value:0},lift:{value:0}},-6,{side:Ie}),this.clouds=n(new Ke(1300,1300),_u,Qx,{map:{value:null},eye:{value:new L},tone:{value:new L}},-5,{side:2,transparent:!0}),this.land=n(new Ke(1e3,1e3),_u,Kx,{...this.edge,map:{value:null},light:{value:new L(1,1,1)},eye:{value:new L},there:{value:0}},-4,{side:2}),this.clouds.rotation.x=this.land.rotation.x=-Math.PI/2,this.meshes=[this.sky,this.clouds,this.land]}go(t,e){this.place=We[t]?t:"lake",this.hour=vu(this.place,e);let n=We[this.place].hours[this.hour],s=this.sky.material.uniforms;this.at=n,this.view=this.picture(`scene/${this.place}-${this.hour}${this.soft?"-soft":""}.webp`,qn),this.below=null,s.map.value=this.view,sa(s.above.value,n.above),sa(this.edge.haze.value,n.haze),sa(this.edge.glow.value,n.glow??n.haze),this.edge.sun.value=(n.at||0)/360,this.land.material.uniforms.light.value.set(...pl(We[this.place].land||this.place,this.hour).floor),sa(this.clouds.material.uniforms.tone.value,{day:16777215,evening:9143184,night:1842988}[this.hour])}picture(t,e,n){let s=this.kit.texture(t,{smooth:!0});return s.wrapS!==e&&(s.wrapS=e,n?(s.wrapT=e,s.generateMipmaps=!0,s.minFilter=ci,s.anisotropy=4):s.minFilter=we),s}fly(){if(this.below||!We[this.place].land)return;this.below=this.land.material.uniforms.map.value=this.picture(`scene/${We[this.place].land}-land.webp`,ys,!0);let t=this.kit.texture("game/clouds.png");t.wrapS=t.wrapT=qn,t.magFilter=t.minFilter=te,this.clouds.material.uniforms.map.value=t}show({yaw:t,base:e,flying:n,x:s,y:r,z:a,eye:o}){let l=n&&!!We[this.place].land,c=this.sky.material.uniforms;l&&this.fly(),this.edge.turn.value=(this.at.face-180+e*180/Math.PI)/360,c.look.value=.5-t/Math.PI/2,c.air.value=l?1:0,c.lift.value=n&&!l?.55:0,c.there.value=this.view.userData.ready?1:0,this.land.visible=this.clouds.visible=l,l&&(this.land.position.set(s,r-52,a),this.clouds.position.set(s,r+46,a),this.land.material.uniforms.eye.value.copy(o),this.clouds.material.uniforms.eye.value.copy(o),this.land.material.uniforms.there.value=this.below.userData.ready?1:0,this.clouds.visible=!!this.clouds.material.uniforms.map.value.userData.ready)}dispose(){for(let t of this.meshes)t.geometry.dispose(),t.material.dispose()}};var Xe=.9375/16,as=1.8,ml=.6,bu=14,wu=.25,Ns=.6662,ty=9,oa=(i,t)=>{if(i==null)return 0;let e=i[0];for(let n=1;n<i.length;n++){let[s,r,a=0,o]=i[n];if(o==="ramp"){let l=Rt((t-r)/a,0,1);e+=s*l*l*(3-2*l)}else if(o==="pulse")e+=s*Math.sin(Math.PI*Rt((t-r)/a,0,1));else{let l=Math.sin(t*r+a);e+=s*(o==="abs"?Math.abs(l):o==="step"?Math.round(l*2)/2:l)}}return e};function Su(i,t){let e=Math.sin(Math.sqrt(t)*Ut)*.2,n=Math.sin((1-(1-t)**4)*Math.PI),s=Math.sin(t*Math.PI)*-(i.head.x-.7)*.75;i.body.y=e,i.rightArm.pz=Math.sin(e)*5,i.rightArm.px=-Math.cos(e)*5,i.leftArm.pz=-Math.sin(e)*5,i.leftArm.px=Math.cos(e)*5,i.rightArm.y+=e*3,i.leftArm.y+=e,i.leftArm.x+=e,i.rightArm.x-=n*1.2+s,i.rightArm.z+=Math.sin(t*Math.PI)*-.4}function Eu(i,t,e){let n=t.ticks?t.bell?Math.sin(Math.PI*Rt(e/t.ticks,0,1)):Rt(Math.min(e/5,(t.ticks-e)/5),0,1):Rt(e/5,0,1),s=t.body;for(let[r,a]of Object.entries(t.pose||{}))for(let[o,l]of Object.entries(a))i[r][o]=tt(n,i[r][o],oa(l,e));return s?{spin:Wt(oa(s.spin,e)+(s.turn||0)*e)*n,drop:oa(s.drop,e)*n,tip:Wt(oa(s.tip,e))*n}:{spin:0,drop:0,tip:0}}var Au={wings:"off",halo:"off",aura:"off",trail:"off",elytra:"off",pet:"off",tool:"off",death:"dissolve",hit:"shards",swing:"off",arrow:"off",jump:"ring",nick:"off",color:"#46abff",tune:""},ey={size:1,speed:1,glow:1,amount:1,color:""},Tu=i=>Math.floor(i)+(K()<i%1?1:0),Ru=Object.keys(Rs),la=46,Cu=new Set(["mob","boxes","mini"]),gl=(i,t)=>i==="rainbow"?Ps(t*.008,.75,1):He(i);function Pu(i,t,e,n){let s=i.colors.map(r=>ge(r,n));return Array.from({length:t},(r,a)=>{let o=t>1?a/(t-1):0;if(i.speed)return Wr(s,o*.6-e*i.speed);let l=o*(s.length-1),c=Math.min(s.length-2,Math.floor(l));return s.length>1?Me(s[c],s[c+1],l-c):s[0]})}var Fs=class{constructor(t,e={}){this.kit=t,this.field=new ea(t),this.pose=Object.fromEntries(yi.map(n=>[n,{x:0,y:0,z:0,px:0,py:0,pz:0}])),this.look={...Au},this.effect=null,this.clock=Math.floor(K()*200),this.cues=[],this.ribbon=[],this.gaze={yaw:0,pitch:0,wantYaw:0,wantPitch:0},this.shots=[],this.reset(),this.act("stand"),this.wear(e)}reset(){this.b={x:0,y:0,z:0,px:0,py:0,pz:0,yaw:0,pyaw:0,vy:0,pitch:0,ppitch:0,walk:0,amount:0,pamount:0,bob:0,pbob:0,walked:0,pwalked:0,cx:0,cy:0,cz:0,pcx:0,pcy:0,pcz:0,swing:-1,ground:!0,fast:!1,flown:0,death:0},this.fold={x:Wt(15),z:Wt(-15),px:Wt(15),pz:Wt(-15)},this.beat={phase:0,pphase:0,fast:0,pfast:0},this.pet=null,this.ribbon.length=0,this.cues.length=0,this.shots.length=0,this.field.clear()}wear(t){t.look&&(this.look={...Au,...t.look}),"effect"in t&&(this.effect=t.effect),this.worn={...this.worn,...t},this.sets=Is(this.look.tune),this.wings=this.pick("wings"),this.halo=this.pick("halo"),this.aura=this.pick("aura"),this.trail=this.pick("trail"),this.trail?.ribbon||(this.ribbon.length=0),this.glow=this.pick("elytra"),this.friend=this.pick("pet"),this.stroke=this.pick("swing"),this.tool=this.pick("tool"),this.flight=this.pick("arrow"),this.nick=this.pick("nick"),this.dust=this.effect?.type?this.kit.looks.effect[this.effect.type]:null,this.pet?.id!==this.look.pet&&(this.pet=null)}pick(t){let e=this.look[t];return ou(typeof e=="object"?e:e&&e!=="off"&&this.kit.looks[t][e]||null,this.set(t).dye)}set(t){return this.sets[t]||ey}hue(t){return gl(this.set(t).color||this.look.color,this.clock)}get holds(){return this.action==="wield"?Ru[Math.floor(this.since/la)%Ru.length]:this.action==="hit"||this.action==="swing"?"sword":this.action==="shoot"?"bow":this.tool&&["stand","run","jump"].includes(this.action)?"sword":null}act(t,e=""){let n=this.action;if(this.action=t,this.emote=t==="emote"?this.kit.looks.emote[e]:null,this.since=0,n==="fly"!=(t==="fly")||n==="die"||t==="die"){let s=this.clock;this.reset(),this.clock=s}t==="fly"?(this.b.y=this.b.py=this.b.cy=this.b.pcy=60,this.b.ground=!1,this.b.flown=12,this.fold={x:Wt(20),z:Wt(-90),px:Wt(20),pz:Wt(-90)}):t!=="jump"&&Object.assign(this.b,{y:0,py:0,vy:0,ground:!0}),this.field.ground=t==="fly"?null:0}warm(t){for(let e=0;e<t;e++)this.tick()}tick(){this.clock++,this.since++,this.field.tick(),this.move();let t=this.b;if(this.trail&&this.action==="fly"?this.fly(this.circle("trail")):this.ribbon.length&&this.ribbon.shift(),t.death<=20){if(this.trail?.steps&&t.ground&&this.clock%2===0){let e=t.x-t.px,n=t.z-t.pz;if(e*e+n*n>.0016){let s=Math.floor(this.clock/4)%2?.16:-.16,r=[t.x-Math.cos(t.yaw)*s,t.y+.06,t.z-Math.sin(t.yaw)*s];this.bear(this.trail.steps,this.circle("trail"),r)}}if(this.aura&&this.run(this.aura,this.circle("aura"),1),this.dust&&this.run(this.dust,{...this.circle("effect"),own:gl(this.effect.color||"#46abff",this.clock)},Rt(Number(this.effect.density)||.6,.1,1)),this.halo?.emit&&this.run(this.halo,this.circle("halo"),1),this.wings?.emit&&this.action!=="fly"&&this.run(this.wings,this.circle("wings"),1),this.tool?.emit&&this.holds&&this.holds!=="bow"&&this.run(this.tool,this.circle("tool"),1),this.emote?.emit)for(let e of this.emote.emit)Ds(this.field,e,{...this.circle(""),t:this.since,clock:this.since})}for(let e of this.cues)xu(this.field,e.steps,{...e.c,t:e.t,clock:e.t}),e.t++;if(this.cues=this.cues.filter(e=>e.t<e.life),this.shots.length){let e=this.circle("arrow");for(let n of this.shots)this.flies(n,e)}this.shots=this.shots.filter(e=>e.age<70),this.companion()}get draw01(){return this.action==="shoot"?Rt((this.since%48-4)/20,0,1)*(this.since%48<27?1:0):0}shoot(){let t=this.b,e=.94,n=-Math.sin(t.yaw),s=Math.cos(t.yaw);this.shots=[{x:t.x+n*.7,y:t.y+1.45,z:t.z+s*.7,vx:n*e,vy:-.03,vz:s*e,path:[],age:0,still:!1}]}get butt(){let{x:t,z:e,yaw:n}=this.b;return{x:t-Math.sin(n)*5.1,z:e+Math.cos(n)*5.1}}flies(t,e){if(t.px=t.x,t.py=t.y,t.pz=t.z,t.age++,!t.still){let r=Math.hypot(this.butt.x-t.x,this.butt.z-t.z)-.58,a=Math.min(1,r/Math.hypot(t.vx,t.vz));t.x+=t.vx*a,t.y+=t.vy*a,t.z+=t.vz*a,a<1?t.still=!0:(t.vx*=.99,t.vz*=.99,t.vy=t.vy*.99-.05);let o=Math.hypot(t.x-t.px,t.y-t.py,t.z-t.pz),l=Math.max(1,Math.round(o/.4));if(this.flight?.emit)for(let c=1;c<=l;c++)this.bear(this.flight.emit,e,[tt(c/l,t.px,t.x),tt(c/l,t.py,t.y),tt(c/l,t.pz,t.z)])}let n=this.flight?.ribbon,s=n?.jag||0;if(n){if(t.x!==t.px||t.z!==t.pz)for(let r of[.5,1])t.path.push([...[tt(r,t.px,t.x),tt(r,t.py,t.y),tt(r,t.pz,t.z)].map(a=>s?a+(K()*2-1)*s:a),t.age-1+r]);t.path=t.path.filter(r=>t.age-r[3]<bu*(n.long||1)*e.amount)}}sweep(){let t=this.b,{slash:e,emit:n=[]}=this.stroke,s=this.circle("swing");this.last={x:t.x,y:t.y+1.12,z:t.z,yaw:t.yaw,radius:(e.radius||1.35)*s.size},this.field.add({kind:"slash",fixed:!0,...this.last,paint:e.color,c:s.own,width:e.width*s.size,lines:e.lines,age:0,life:e.life||9,shine:s.glow});for(let r of n)Ds(this.field,r,s)}run(t,e,n){for(let s=Tu(e.amount);s>0;s--)if(!(K()>=(t.rate??1)*n))for(let r of t.emit)Ds(this.field,r,e)}bear(t,e,n){for(let s of t)for(let r=Tu(e.amount);r>0;r--)Ds(this.field,s,e,n)}circle(t){let e=this.b,{size:n,glow:s,amount:r}=this.set(t);return{x:e.x,y:e.y,z:e.z,h:as,w:ml,yaw:e.yaw,clock:this.clock,t:this.clock,own:this.hue(t),size:n,glow:s,amount:r,part:(a,o,l)=>this.spot(a,o,l)}}move(){let t=this.b,e=this.since,n=this.clock;t.px=t.x,t.py=t.y,t.pz=t.z,t.pyaw=t.yaw,t.ppitch=t.pitch;let s=0;if(t.fast=!1,this.action==="run")s=.28,t.yaw=Math.sin(n*.035)*.42,t.fast=!0;else if(this.action==="fly")s=.78,t.yaw=Math.sin(n*.031)*.75,t.pitch=Math.sin(n*.023)*.22,t.y-=Math.sin(t.pitch)*s,t.fast=!0;else if(this.action==="jump")t.ground&&e%26===2&&(t.ground=!1,t.vy=.42,this.cue("jump",t,as,ml)),t.ground||(t.y+=t.vy,t.vy=(t.vy-.08)*.98,t.y<=0&&(t.y=0,t.vy=0,t.ground=!0));else if(this.action==="hit"||this.action==="swing"){let d=e%(this.action==="hit"?28:22);d===6&&(t.swing=0),d===7&&this.stroke&&this.sweep(),d===8&&this.action==="hit"&&this.strike()}else if(this.action==="wield")(e%la===18||e%la===27)&&(t.swing=0),e%la===19&&this.stroke&&this.holds!=="pickaxe"&&this.sweep();else if(this.action==="shoot")e%48===27&&this.shoot();else if(this.action==="die"){if(t.death++,t.death===1&&this.cue("death",t,as,ml),t.death===20)for(let d=0;d<20;d++)this.field.spawn({p:"poof",spread:[.02,.02,.02]},this.circle(""),{x:t.x+(K()-.5)*1.2,y:t.y+K()*.6,z:t.z+(K()-.5)*1.2,a:0,cx:t.x,cz:t.z});t.death>20+this.rest&&this.act("die")}if(s){let d=s*(this.action==="fly"?Math.cos(t.pitch):1);t.x-=Math.sin(t.yaw)*d,t.z+=Math.cos(t.yaw)*d}let r=t.x-t.px,a=t.z-t.pz,o=Math.hypot(r,a);t.pamount=t.amount,t.amount+=(Math.min(1,o*4)-t.amount)*.4,t.walk+=t.amount,t.pbob=t.bob,t.bob+=((t.ground&&!t.death?Math.min(.1,o):0)-t.bob)*.4,t.pwalked=t.walked,t.walked+=o*.6,t.swing>=0&&++t.swing>6&&(t.swing=-1),t.flown=this.action==="fly"?t.flown+1:0,t.pcx=t.cx,t.pcy=t.cy,t.pcz=t.cz,t.cx+=(t.x-t.cx)*.25,t.cy+=(t.y-t.cy)*.25,t.cz+=(t.z-t.cz)*.25;let l=this.fold;l.px=l.x,l.pz=l.z;let c=Wt(15),h=Wt(-15);if(this.action==="fly"){let d=Math.max(0,Math.sin(t.pitch)),g=1-d**1.5;c=tt(g,Wt(15),Wt(20)),h=tt(g,Wt(-15),Wt(-90))}l.x+=(c-l.x)*.3,l.z+=(h-l.z)*.3;let u=this.beat;u.pphase=u.phase,u.pfast=u.fast,u.fast+=((t.fast||!t.ground?1:0)-u.fast)*.25,this.wings&&(u.phase+=tt(u.fast,(this.wings.flap||[.16,3.2])[1],(this.wings.fast||[.32,9])[1])/20*this.set("wings").speed);let f=this.gaze;f.pyaw=f.yaw,f.ppitch=f.pitch,f.yaw+=(f.wantYaw-f.yaw)*.3,f.pitch+=(f.wantPitch-f.pitch)*.3,this.emote?.ticks&&e>this.emote.ticks+16&&(this.since=0)}get target(){let t=this.b;return{...this.circle("hit"),x:t.x-Math.sin(t.yaw)*1.35,z:t.z+Math.cos(t.yaw)*1.35,h:1.7,w:.6,yaw:t.yaw+Math.PI,clock:0,t:0,part:null}}strike(){this.struck=this.clock,this.cue("hit",null,1.7,.6,this.target)}cue(t,e,n,s,r){let a=this.pick(t)?.steps;if(this.rest=26,!a)return;let o=1;for(let l of a)o=Math.max(o,(l.after||0)+(l.for||1));t==="death"&&(this.rest=Math.max(26,Math.min(230,Math.max(...a.map(l=>(l.after||0)+(l.for||1)+(Array.isArray(l.life)?l.life[1]:l.life||30))))-14)),this.cues.push({steps:a,t:0,life:o,c:r||{...this.circle(t),x:e.x,y:e.y,z:e.z,h:n,w:s}})}tips(t){let e=this.b,n=this.fold,s=tt(t,e.pyaw,e.yaw),r=tt(t,e.ppitch,e.pitch),a=tt(t,n.px,n.x),o=tt(t,n.pz,n.z),l=[tt(t,e.px,e.x),tt(t,e.py,e.y),tt(t,e.pz,e.z)],c=Math.sin(s),h=Math.cos(s),u=Math.sin(r),f=Math.cos(r),d=-19*Math.cos(a),g=2+19*Math.sin(a),x=5-5*Math.cos(o)+d*Math.sin(o),p=(24+5*Math.sin(o)+d*Math.cos(o))*Xe,M=g*Xe;return[1,-1].map(y=>{let b=y*x*Xe;return[l[0]+b*h-c*(f*p+u*M),l[1]-u*p+f*M,l[2]+b*c+h*(f*p+u*M)]})}fly(t){let e=this.tips(0),{ribbon:n}=this.trail;if(n){let s=n.jag||0;this.ribbon.push(e.map(a=>s?a.map(o=>o+(K()*2-1)*s):a));let r=Math.round(32*(n.long||1)*t.amount);for(;this.ribbon.length>r;)this.ribbon.shift()}this.trail.tips&&this.bear(this.trail.tips,t,e[Math.floor(K()*2)])}companion(){let t=this.friend;if(!t||this.b.death>20){this.pet=null;return}let e=this.b,n=-Math.cos(e.yaw),s=-Math.sin(e.yaw),r=-Math.sin(e.yaw),a=Math.cos(e.yaw),o=Cu.has(t.kind),l=this.pet,c=!l;c&&(l=this.pet={id:this.look.pet,x:0,y:0,z:0,yaw:e.yaw,walk:0,amount:0,pamount:0,age:Math.floor(K()*100),still:0,carried:!1}),l.px=l.x,l.py=l.y,l.pz=l.z,l.pyaw=l.yaw,l.pamount=l.amount,l.age++;let h=(x,m,p,M)=>{l.x=x,l.y=m,l.z=p,M&&(l.px=x,l.py=m,l.pz=p)},u=(x,m)=>{let p=(x-l.yaw)%Ut;p>Math.PI&&(p-=Ut),p<-Math.PI&&(p+=Ut),l.yaw+=Rt(p,-m,m)},f=0;if(t.move==="fly"){let x=o?t.mob==="ghast"?1.75:1.45:as*.92,m=e.x+n*.75-r*.35,p=e.y+x+Math.sin(this.clock/9)*.12,M=e.z+s*.75-a*.35;c?h(m,p,M,!0):h(l.x+(m-l.x)*.22,l.y+(p-l.y)*.22,l.z+(M-l.z)*.22),u(e.yaw,Wt(12))}else if(t.move==="shoulder"||t.move==="back")h(e.x-n*.42,e.y+1.42,e.z-s*.42,c),l.yaw=e.yaw,l.carried=!0,l.riding=t.move==="back"&&this.action!=="fly"&&!this.worn.backModel;else if(this.action==="fly")h(e.x+n*.42,e.y+1.42,e.z+s*.42,!l.carried),l.carried=!0,l.yaw=e.yaw;else{let x=e.x+n*.9-r*.5,m=e.z+s*.9-a*.5,p=x-l.x,M=m-l.z,y=Math.hypot(p,M);c||l.carried||y>8?(h(x,0,m,!0),l.carried=!1,l.yaw=e.yaw):y>.1?(f=Math.min(y,Math.max(.1,y*.3)),h(l.x+p/y*f,0,l.z+M/y*f),u(Math.atan2(-p,M),Wt(30)),l.still=0):(u(e.yaw,Wt(8)),l.still++)}if(l.amount+=(Math.min(1,f*4)-l.amount)*.4,l.walk+=l.amount,t.kind!=="mini")return;let{gaze:d,emote:g}=this;(l.past||=[]).push({up:this.action==="fly"?0:e.y,yaw:d.yaw,pitch:d.pitch,swing:e.swing,emote:g,since:this.since}),l.past.length>ty+1&&l.past.shift()}littlePose(t){let e=this.pet,n=e.age+t,s=this.small||=Object.fromEntries(yi.map(y=>[y,{}])),[r,a=r]=e.past;for(let y of yi){let[b,w,R]=Hr[y];Object.assign(s[y],{x:0,y:0,z:0,px:b,py:w,pz:R})}let{head:o,rightArm:l,leftArm:c,rightLeg:h,leftLeg:u}=s,f={spin:0,drop:0,tip:0,up:0},d=n%240,g=Rt(Math.min(d-178,222-d)/7,0,1),x=Math.sin(n*.75)*.32;if(o.x=Math.sin(n*.031)*.14,o.y=Math.sin(n*.045)*.6*(1-g),e.riding)return Object.assign(l,{x:-1.15+Math.sin(n*.067)*.04,z:.22}),Object.assign(c,{x:tt(g,-1.15+Math.sin(n*.067+1)*.04,-2.9),z:tt(g,-.22,x-.3)}),{p:s,whole:f};if(e.carried)return Object.assign(h,{x:-1.42+Math.sin(n*.16)*.2,y:.14}),Object.assign(u,{x:-1.42+Math.sin(n*.16+1.9)*.2,y:-.14}),Object.assign(l,{x:-.25,z:1.25+Math.sin(n*.067)*.05}),Object.assign(c,{x:tt(g,-.62,-2.9),z:tt(g,-.12,x-.3)}),{p:s,whole:f};let m=(e.walk-e.amount*(1-t))*Ns*1.5,p=tt(t,e.pamount,e.amount),M=tt(t,r.up,a.up);p<.1&&(r.yaw||r.pitch)&&(o.x=tt(t,r.pitch,a.pitch),o.y=tt(t,r.yaw,a.yaw)),l.x=Math.cos(m+Math.PI)*p,c.x=Math.cos(m)*p,h.x=Math.cos(m)*1.4*p,u.x=Math.cos(m+Math.PI)*1.4*p;for(let[y,b]of[[l,1],[c,-1]])y.z+=b*(Math.cos(n*.09)*.05+.05);return r.swing>=0?Su(s,Rt((r.swing-1+t)/6,0,1)):g&&!r.emote&&p<.1&&M<.05&&Object.assign(l,{x:tt(g,0,-2.9),z:x*g+.3*g}),r.emote&&Object.assign(f,Eu(s,r.emote,r.since+t-1)),f.up=M,{p:s,whole:f}}stance(t){let e=this.b,n=this.pose,s=this.clock+t,r=this.action==="fly";for(let c of yi){let h=Hr[c],u=n[c];u.x=u.y=u.z=0,[u.px,u.py,u.pz]=h}let a=e.walk-e.amount*(1-t),o=Math.min(1,tt(t,e.pamount,e.amount))/(r?60:1),l=this.gaze;n.head.x=r?-Math.PI/4:tt(t,l.ppitch??0,l.pitch),n.head.y=r?0:tt(t,l.pyaw??0,l.yaw),n.rightArm.x=Math.cos(a*Ns+Math.PI)*o,n.leftArm.x=Math.cos(a*Ns)*o,n.rightLeg.x=Math.cos(a*Ns)*1.4*o,n.leftLeg.x=Math.cos(a*Ns+Math.PI)*1.4*o,n.rightLeg.y=n.rightLeg.z=.005,n.leftLeg.y=n.leftLeg.z=-.005,this.holds&&(n.rightArm.x=n.rightArm.x*.5-Math.PI/10),this.action==="wield"&&Object.assign(n.rightArm,{x:-.92+Math.sin(s*.05)*.05,y:.5}),this.draw01>0&&(Object.assign(n.rightArm,{x:-Math.PI/2+n.head.x,y:-.1+n.head.y}),Object.assign(n.leftArm,{x:-Math.PI/2+n.head.x,y:.5+n.head.y})),e.swing>=0&&Su(n,Rt((e.swing-1+t)/6,0,1));for(let[c,h]of[[n.rightArm,1],[n.leftArm,-1]])c.z+=h*(Math.cos(s*.09)*.05+.05),c.x+=h*Math.sin(s*.067)*.05;return this.emote?Eu(n,this.emote,this.since+t-1):{spin:0,drop:0,tip:0}}capeSwing(t){let e=this.b,n=tt(t,e.pcx,e.cx)-tt(t,e.px,e.x),s=tt(t,e.pcy,e.cy)-tt(t,e.py,e.y),r=tt(t,e.pcz,e.cz)-tt(t,e.pz,e.z),a=tt(t,e.pyaw,e.yaw),o=Math.sin(a),l=-Math.cos(a),c=Rt((n*o+r*l)*100,0,150),h=Rt((n*l-r*o)*100,-20,20),u=Rt(s*10,-6,32)+Math.sin(tt(t,e.pwalked,e.walked)*6)*32*tt(t,e.pbob,e.bob);return[Wt(6+c/2+u),-Wt(180-h/2),-Wt(h/2)]}bends(t){let e=this.wings,n=tt(t,this.beat.pfast,this.beat.fast),s=tt(t,this.beat.pphase,this.beat.phase),r=e.flap||[.16,3.2],a=e.fast||[.32,9],o=tt(n,r[0],a[0]);return e.pairs.map(l=>{let c=l.open??e.open??.42,h=e.bend??.3;return tu(l.span,u=>{let f=Math.sin(s+(l.phase||0)-u*1.1);return e.steps&&(f=Math.round(f*e.steps)/e.steps),c+o*f+h*(u-.35)})})}spot(t,e,n){let s=this.b,r=(b,w,R,A=s.yaw)=>[s.x+b*Math.cos(A)-R*Math.sin(A),s.y+w,s.z+b*Math.sin(A)+R*Math.cos(A)];if(t==="crown")return r(Math.cos(n)*e,2.02,Math.sin(n)*e);if(t==="slash")return this.last&&ta(this.last,.1+K()*.85,this.last.radius*(.72+K()*.3));if(t==="face"||t==="hand"||t==="blade"){let{drop:b,spin:w}=this.stance(1);if(t!=="face"){let[R,A,P]=this.hand(t==="blade"?.25+K()*.75:0);return r(R*Xe,A*Xe-b,P*Xe,s.yaw+w)}return this.emote?.body?.tip?r((K()-.5)*.12,.3,-.6):r((K()-.5)*.12,1.52-b,.32,s.yaw+w)}if(!this.wings)return null;let a=Math.floor(K()*this.wings.pairs.length),o=this.wings.pairs[a],l=.3+K()*.65,c=.2+K()*.6,[h,u]=eu(this.bends(1)[a],l,0),f=K()<.5?1:-1,d=o.roll||0,g=.1+o.top+c*o.height,x=.1+o.top+o.height/2,m=g-x,{size:p}=this.set("wings"),M=h*Math.cos(d)-m*Math.sin(d),y=wu+(x+h*Math.sin(d)+m*Math.cos(d)-wu)*p;return r(f*(.05+M)*p*.9375,1.40625-y*.9375,-(.15+u*p)*.9375)}hand(t=0){let e=this.pose.rightArm,n=t*this.set("tool").size,s=t?-8.6-2.6*n:-11,r=t?.7+14.8*n:0,a=s*Math.cos(e.x)-r*Math.sin(e.x),o=s*Math.sin(e.x)+r*Math.cos(e.x),l=-Math.cos(e.y)-o*Math.sin(e.y);return[e.px+l*Math.cos(e.z)+a*Math.sin(e.z),24-e.py+a*Math.cos(e.z)-l*Math.sin(e.z),-e.pz-Math.sin(e.y)+o*Math.cos(e.y)]}draw(t,e,n,s){let r=(this.clock+n)/20,a=this.b.death<=20;if(this.field.draw(t,e,n),this.flight?.ribbon)for(let h of this.shots){let u=bu*(this.flight.ribbon.long||1)*this.set("arrow").amount;h.path.length>1&&this.strip(t,e,h.path,this.flight.ribbon,r,"arrow",0,f=>Rt(1-(h.age+n-1-f[3])/u,0,1))}if(!a)return;this.ribbon.length>1&&this.drawRibbon(t,e,n,r),this.steady(t,e,n),this.wings&&this.action!=="fly"&&this.drawWings(e,n,r),this.halo&&this.drawHalo(t,e,r,s.head),this.glow&&this.action==="fly"&&e.elytra(this.glow,ge(this.glow.color,this.hue("elytra")),(this.glow.colors||[]).map(He),r*this.set("elytra").speed,this.set("elytra").glow),this.pet&&!Cu.has(this.friend.kind)&&this.drawFigure(t,e,n,r);let o=this.b,l=this.aura?.light,c=tt(n,o.py,o.y)+as*.55;l&&this.action!=="fly"&&t.board(e.light("glow"),tt(n,o.px,o.x),c,tt(n,o.pz,o.z),1.25,1.25,0,ge(l,this.hue("aura")),(.2+.07*Math.sin(r*3))*e.bloom*this.set("aura").glow)}steady(t,e,n){let s=this.b,r=tt(n,s.px,s.x),a=tt(n,s.py,s.y),o=tt(n,s.pz,s.z);for(let[l,c]of[[this.aura,this.hue("aura")],[this.dust,gl(this.effect?.color||"#46abff",this.clock)],[this.emote,this.hue("")]])for(let h of l?.emit||[]){if(!h.steady)continue;let u=h.radius[0],f=this.kit.sprite(h.art);for(let d=0;d<h.count;d++){let g=(this.clock+n)*h.speed+(h.phase||0)*Ut+d*Ut/h.count,x=r+Math.cos(g)*u,m=a+h.height[0]*as+Math.sin(g)*u*(h.tilt||0),p=o+Math.sin(g)*u,M=ge(h.color,c);t.board(e.colour("sprites"),x,m,p,h.size,h.size,0,h.glow?M:Me(0,M,e.day),1,f),h.glow&&t.board(e.light("glow"),x,m,p,h.size*2.4,h.size*2.4,0,M,h.glow*e.bloom)}}}drawRibbon(t,e,n,s){let r=this.action==="fly"?[...this.ribbon,this.tips(n)]:this.ribbon;for(let a=0;a<2;a++)this.strip(t,e,r.map(o=>o[a]),this.trail.ribbon,s,"trail",a)}strip(t,e,n,s,r,a,o=0,l=null){let c=n.length,h=e.colour("ribbon"),u=e.light("ribbon"),{size:f,glow:d}=this.set(a),g=this.hue(a),x=e.bloom*d,m=null,p=null,M=0,y=0;for(let b=0;b<c;b++){let w=n[b],R=n[Math.max(0,b-1)],A=n[Math.min(c-1,b+1)],P=l?l(w):b/(c-1),_=f*s.width*(s.up?Math.min(1,P*1.5):l?.35+.65*P:P),S;if(s.up)S=[0,_*(1+.25*Math.sin(b*.7+r*2+o)),0];else{let k=w[0]-t.eye[0],j=w[1]-t.eye[1],B=w[2]-t.eye[2],G=A[0]-R[0],$=A[1]-R[1],Z=A[2]-R[2];S=[$*B-Z*j,Z*k-G*B,G*j-$*k];let I=Math.hypot(...S);S=I<1e-6?[0,_,0]:S.map(W=>W*_/I)}let Y=[w[0]-S[0],w[1]-S[1],w[2]-S[2]],J=[w[0]+S[0],w[1]+S[1],w[2]+S[2]],D=dl(s.color,P,r,g),z=P*(l?1:P)*.95;if(m){let k=[...m,...p,...J,...Y];h.quad(k,M,y*.75,0,0,1,1,D,z*.75),u.quad(k,M,y*.45*x,0,0,1,1,D,z*.45*x)}m=Y,p=J,M=D,y=z}}drawWings(t,e,n){let s=this.wings,r=this.bends(e),a=s.pulse||[.7,.3,2.4],{size:o,glow:l}=this.set("wings"),c=(a[0]+a[1]*Math.sin(n*a[2]))*l,h=this.hue("wings"),u=ge(s.tint,h),f=ge(s.light,h);s.pairs.forEach((d,g)=>{d.art&&t.wing(d,"lit",d.art,r[g],u,1,o),d.glow&&(t.wing(d,"colour",d.glow,r[g],f,Math.min(1,c*(s.day??.4)),o),t.wing(d,"light",d.glow,r[g],f,c*t.bloom,o))})}drawHalo(t,e,n,s){let r=this.halo,{size:a,speed:o,glow:l}=this.set("halo"),c=this.hue("halo"),h=ge(r.color,c),u=(r.y??-.68)+Math.sin(n*2)*.02,f=e.bloom*l,d=(g,x,m)=>s([g*16*a,-(u+(x-u)*a)*16,-m*16*a]);for(let g of r.layers){let x=g.color?ge(g.color,c):h,m=n*o*(g.spin??.8)+(g.phase||0)*Ut,[p,M]=g.tilt||[0,0],y=u+(g.y||0),b=(R,A,P=0)=>{let _=Math.cos(A)*R,S=Math.sin(A)*R,Y=P*Math.cos(p)-S*Math.sin(p),J=P*Math.sin(p)+S*Math.cos(p);return d(_*Math.cos(M)-Y*Math.sin(M),y+_*Math.sin(M)+Y*Math.cos(M),J)},w=(R,A,P,_=[0,0,1,1])=>{e.colour(R).quad(A,x,P*.95,..._),e.light(R).quad(A,x,P*f,..._)};if(g.ring){let[R,A]=g.ring,P=40,_=(R+A)/2,S=g.parts||1,Y=Ut/S;for(let J=0;J<S;J++){let D=m+J*Y,z=S>1?Y-(g.gap||0):Ut,k=Math.ceil(P*z/Ut),j=S>1&&g.scatter||0,B=j*(1+Math.sin(n*1.3+J*2)),G=j*.8*Math.sin(n*1.1+J*1.7);for(let $=0;$<k;$++){let Z=D+z*$/k,I=D+z*($+1)/k,W=.85+.15*Math.sin(n*3+$);w("ribbon",[...b(R+B,Z,G),...b(A+B,Z,G),...b(A+B,I,G),...b(R+B,I,G)],W),g.rim&&w("ribbon",[...b(_+B,Z,G-g.rim),...b(_+B,Z,G+g.rim),...b(_+B,I,G+g.rim),...b(_+B,I,G-g.rim)],W)}}}else if(g.sprite){let R=this.kit.sprite(g.sprite);for(let A=0;A<g.count;A++){let P=m+A*Ut/g.count,_=g.wave?g.wave*Math.sin(n*2.6+A*2):0,[S,Y,J]=b(g.radius,P,_),D=g.size*a*.9375*(1+(g.beat||0)*Math.max(0,Math.sin(n*5+A))**2),z=g.flap?D*(.25+.75*Math.abs(Math.sin(n*g.flap+A))):D;t.board(e.colour("sprites"),S,Y,J,z,D,0,x,1,R),t.board(e.light("glow"),S,Y,J,D*2.2,D*2.2,0,x,(g.glow??.55)*f)}}else if(g.band)for(let A=0;A<32;A++){let P=m+Ut*A/32,_=m+Ut*(A+1)/32,S=g.height/2;w(`${g.band}.png`,[...b(g.radius,P,-S),...b(g.radius,_,-S),...b(g.radius,_,S),...b(g.radius,P,S)],.95,[A/32,0,(A+1)/32,1])}else if(g.disc){let R=g.radius,A=(P,_)=>{let S=P*Math.cos(m)-_*Math.sin(m),Y=P*Math.sin(m)+_*Math.cos(m);return d(S*R,y+Y*R,g.back)};w(`${g.disc}.png`,[...A(-1,-1),...A(1,-1),...A(1,1),...A(-1,1)],.8)}else if(g.boxes){for(let[_,S,Y,J,D,z,k]of this.kit.looks.shapes.crown){let j=(G,$,Z)=>{let I=_+G,W=Y+Z;return d(I*Math.cos(m)-W*Math.sin(m),y-(S+$),I*Math.sin(m)+W*Math.cos(m))},B=k?He(k):x;for(let[G,$]of ny){let Z=G.flatMap(([I,W,ot])=>j(I*J,W*D,ot*z));e.sheet("white").quad(Z,Me(0,B,$),1),e.light("white").quad(Z,B,.35*f)}}let[R,A,P]=d(0,y-.06,0);t.board(e.light("glow"),R,A,P,.55*a,.4*a,0,x,.5*f)}}}drawFigure(t,e,n,s){let r=this.pet,a=tt(n,r.px,r.x),o=tt(n,r.py,r.y),l=tt(n,r.pz,r.z),c=this.friend.kind,h=this.hue("pet"),{size:u}=this.set("pet"),f=(c==="orb"?.34:.42)*u;if(t.board(e.colour("glow"),a,o,l,f,f,0,h,.8*.55),t.board(e.light("glow"),a,o,l,f,f,0,h,.8*e.bloom),c==="orb"){t.board(e.colour("glow"),a,o,l,.12*u,.12*u,0,16777215,.9),t.board(e.light("glow"),a,o,l,.12*u,.12*u,0,16777215,e.bloom);for(let d=0;d<3;d++){let g=s*3+d*2.094,x=a+Math.cos(g)*.28*u,m=o+Math.sin(g*1.3)*.08*u,p=l+Math.sin(g)*.28*u;t.board(e.colour("spark"),x,m,p,.07*u,.07*u,s,16777215,.8),t.board(e.light("spark"),x,m,p,.07*u,.07*u,s,16777215,e.bloom)}}else if(c==="cube"){let d=na([0,1,0],s*1.4),g=na([.7071,0,.7071],.85),x=[];for(let m=0;m<3;m++)for(let p=0;p<3;p++)x.push(d[m*3]*g[p]+d[m*3+1]*g[3+p]+d[m*3+2]*g[6+p]);for(let[m,p,M]of[[.13*u,h,.5],[.07*u,16777215,.9]])t.box(e.colour("white"),a,o,l,m,m,m,x,p,M*.8,!0),t.box(e.light("white"),a,o,l,m,m,m,x,p,M*.6*e.bloom)}else t.board(e.sheet("ghost"),a,o,l,.24*u,.24*u,Math.sin(s*2)*.15,Me(16777215,h,.25),.85)}},ny=[[[[-1,1,1],[1,1,1],[1,-1,1],[-1,-1,1]],.86],[[[1,1,-1],[-1,1,-1],[-1,-1,-1],[1,-1,-1]],.78],[[[1,1,1],[1,1,-1],[1,-1,-1],[1,-1,1]],.7],[[[-1,1,-1],[-1,1,1],[-1,-1,1],[-1,-1,-1]],.66],[[[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]],1],[[[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1]],.5]];var pn=32,ha=8,iy=["stone","planks","bricks"],Iu=i=>Math.max(0,iy.indexOf(i.wall)),ca=(i,t)=>[(i.cell+t)%ha*pn,Math.floor((i.cell+t)/ha)*pn],xl=(i,t)=>i.frames?Math.floor(t/i.every)%i.frames:0,yl=i=>Promise.all([i.image("graffiti.png"),i.image("walls.png")]);function _l(i,[t,e],n,s,r,a){let o=Math.round(Math.min(a*.74,r*.6)),l=Math.round((r-o)/2),c=Math.round((a-o)/2);i.imageSmoothingEnabled=!1;for(let u=c-o;u<a;u+=o)for(let f=l-Math.ceil(l/o)*o;f<r;f+=o)i.drawImage(e,Iu(n)*16,0,16,16,f,u,o,o);i.drawImage(t,...ca(n,s),pn,pn,l,c,o,o);let h=i.createRadialGradient(r/2,a*.46,o*.45,r/2,a/2,Math.hypot(r,a)*.55);h.addColorStop(0,"rgba(12, 16, 34, 0)"),h.addColorStop(1,"rgba(12, 16, 34, .6)"),i.fillStyle=h,i.fillRect(0,0,r,a)}var ua=class{constructor(t,e){this.look=e;let n=[],s=Iu(e)/3,r=(...m)=>n.push({pos:m,uv:[[s,0],[s,1],[s+1/3,1],[s+1/3,0]]}),a=-1.5,o=2.5,l=-1.6,c=-.6;for(let m=0;m<3;m++){for(let p=a;p<o;p++)r([p,m+1,c],[p,m,c],[p+1,m,c],[p+1,m+1,c]),r([p+1,m+1,l],[p+1,m,l],[p,m,l],[p,m+1,l]),m===2&&r([p,3,l],[p,3,c],[p+1,3,c],[p+1,3,l]);r([a,m+1,l],[a,m,l],[a,m,c],[a,m+1,c]),r([o,m+1,c],[o,m,c],[o,m,l],[o,m+1,l])}let[h,u]=ca(e,0),f=(m,p)=>[(h+m)/(ha*pn),u+p],d=c+.004,g=t.texture("graffiti.png"),x=(m,p,M)=>({map:m,frames:1,ticks:1,blend:p,quads:M});this.wall=new Pn([x(t.texture("walls.png"),!1,n)]),this.paint=new Pn([x(g,!0,[{pos:[[.5,2,d],[.5,1,d],[1.5,1,d],[1.5,2,d]],uv:[f(0,0),f(0,pn),f(pn,pn),f(pn,0)]}])]),this.map=g,this.root=this.wall.root,this.root.add(this.paint.root)}show(t,e){let n=this.map.image?.height||1,[s,r]=ca(this.look,0),[a,o]=ca(this.look,xl(this.look,t));this.paint.parts[0].material.uniforms.frame.value.set((a-s)/(ha*pn),(o-r)/n,1,1/n),this.wall.light(e),this.paint.light(e)}dispose(){this.root.traverse(t=>{t.geometry?.dispose(),t.material?.dispose()})}};var sy=/^(.+)\.still\.png\?v=(\d+)x(\d+)$/;function Lu(i){let t=sy.exec(i||"");return t&&{src:`${t[1]}.png`,frames:Math.max(1,t[2]),ticks:Math.max(1,t[3])}}var zs=class{constructor(t){this.frame=this.nap=0,this.step=e=>{this.frame=0,t(e)===!1?this.nap=setTimeout(()=>this.wake(),250):this.wake()}}wake(){clearTimeout(this.nap),this.dead||(this.frame||=requestAnimationFrame(this.step))}stop(){this.dead=!0,clearTimeout(this.nap),cancelAnimationFrame(this.frame)}},ks=i=>document.documentElement.classList.contains("is-covered")&&!i.closest("dialog");var ry=`
varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,ay=`
uniform sampler2D map; uniform float reach, there; uniform vec3 at, pet, light; varying vec3 vAt;
void main() {
  vec4 c = texture2D(map, vAt.xz);
  float d = distance(vAt.xz, at.xy), shadow = .5 * at.z * smoothstep(.5, .1, d) + .45 * pet.z * smoothstep(.28, .06, distance(vAt.xz, pet.xy));
  gl_FragColor = vec4(c.rgb * light * (1. - min(.6, shadow)), there * smoothstep(reach, reach * .35, d));
}`,oy=new Set(["run","hit","shoot","die"]),ly={sprites:"sprites.png",particles:"game/particles.png"},cy=new Set(["glow","ring","disc","ribbon","spark","white","ghost"]),da=class{forget(t){for(let[e,n]of this.feathers)if(!t.includes(e)){for(let s of Object.values(n))s.removeFromParent(),s.geometry.dispose(),s.material.dispose();this.feathers.delete(e)}}constructor(t,e,{backdrop:n=!0,clear:s=!n,patch:r=0,soft:a=!1}={}){this.kit=t,this.renderer=new bs({canvas:e,alpha:s,antialias:!0,powerPreference:"low-power"}),this.renderer.autoClear=!0,this.renderer.setClearColor(2896720,n?1:0),this.scene=new Ji,this.camera=new ze(32,1,.05,200),this.pen=new Qr,this.batches=new Map,this.pets=new Map,this.feathers=new Map,this.glows=new Map,this.arrows=[],this.light=ra.evening,this.stand=new Zt,this.tilt=new Zt,this.size=new Zt,this.size.scale.setScalar(Xe),this.player=new As(t),this.scene.add(this.stand),this.stand.add(this.tilt),this.tilt.add(this.size),this.size.add(this.player.root),this.label=new Fr(t),this.scene.add(this.label.mesh);let o=(c,h,u,f={})=>new le({vertexShader:c,fragmentShader:h,uniforms:u,blending:gi,blendSrcAlpha:$n,blendDstAlpha:ts,depthWrite:!1,...f}),l=(c,h)=>(c.frustumCulled=!1,c.renderOrder=h,this.scene.add(c),c);this.patch=r,n&&(this.photos=new aa(t,a)),(n||r)&&(this.floor=l(new Vt(new Ke(26,26),o(ry,ay,{map:{value:t.texture("game/floor/grass.png",{repeat:!0})},light:{value:new L(1,1,1)},there:{value:1},reach:{value:6.5},at:{value:new L},pet:{value:new L}})),-3),this.floor.rotation.x=-Math.PI/2,this.ground=1),this.out={kit:t,day:1,bloom:1,colour:c=>this.batch("colour",c),light:c=>this.batch("light",c),sheet:c=>this.batch("sheet",c),ice:()=>this.batch("sheet","game/ice.png"),wing:(c,h,u,f,d,g,x)=>{let m=this.wing(c,h,u);m&&(m.paint(f,d,g,this.out.day,this.hurt),m.scale.setScalar(x),m.position.set(0,-4*(1-x),-2.4*(1-x)))},elytra:(...c)=>this.elytra(...c)}}wing(t,e,n){let s=this.feathers.get(t);if(s||this.feathers.set(t,s={}),!s[e]){let[,r,a]=/^(.+?)(?:@([0-9a-f]{6}))?$/s.exec(n),o=/[/:]/.test(r)?r:`wing-${r}.png`,l=this.kit.wing(o);if(!l)return null;this.player.body.add(s[e]=new Br(this.kit.plumage(o,a&&`#${a}`),l,t,e))}return s[e]}elytra(t,e,n,s,r){let a=t.full?"full":"line";if(!this.glows.has(a)){let o=this.kit.neonElytra(!!t.full);this.glows.set(a,this.player.wings.flatMap((l,c)=>["colour","light"].map(h=>{let u=new Vr(o,c?-1:1,h);return l.add(u),{mesh:u,layer:h}})))}for(let{mesh:o,layer:l}of this.glows.get(a))o.paint(t,e,n,s,l==="light"?this.out.bloom*r:Math.min(1,.9*r))}batch(t,e){let n=`${t}|${e}`,s=this.batches.get(n);if(!s){let r=this.kit,a=cy.has(e)?r.light(e):r.texture(ly[e]||e);s=new kr(a,t),this.batches.set(n,s),this.scene.add(s.mesh)}return s}mount(t){this.platform&&(this.scene.remove(this.platform.mesh),this.platform.dispose()),this.platform=t,t&&this.scene.add(t.mesh)}go(t,e){let{photos:n}=this;if(n){let s=!!We[t]?.stand;this.scenery=s?null:n,this.patch=s?2.4:0,this.renderer.setClearColor(2896720,s?0:1),s?this.scene.remove(...n.meshes):(n.go(t,e),this.scene.add(...n.meshes),this.place(We[n.place].floor),e=n.hour)}this.hour=e,this.light=pl(this.scenery?.place,e)}place(t){this.floor&&(this.floor.material.uniforms.map.value=this.kit.texture(`game/floor/${t}.png`,{repeat:!0}))}spray(t){this.mural?.look!==t&&(this.mural&&(this.scene.remove(this.mural.root),this.mural.dispose()),this.mural=t?new ua(this.kit,t):null,t&&this.scene.add(this.mural.root))}async park(t){this.garage||=new Zr(this.renderer,this.scene),this.garage.parent||this.scene.add(this.garage),await this.garage.put(t.map(e=>({...e,file:this.kit.url(e.file)})))}drive(t,e,n){let{garage:s,light:r}=this,a=t.yaw;for(let o of[this.stand,this.label.mesh,this.mini?.root,this.mural?.root,this.butt?.root,this.platform?.mesh,...[...this.pets.values()].map(l=>l.root),...this.arrows.map(l=>l.root)])o&&(o.visible=!1);for(let o of this.batches.values())o.begin(),o.end();if(s.visible=!0,s.light(this.hour),this.aim(t,e,n,0,0,0,a),this.scenery?.show({yaw:a,base:t.base??t.yaw,flying:!1,x:0,y:0,z:0,eye:this.camera.position}),this.floor){this.ground=1,this.floor.visible=!0,this.floor.position.set(0,0,0);let o=this.floor.material.uniforms;o.there.value=1,o.light.value.set(...r.floor),o.reach.value=this.patch?Math.max(this.patch,5.5):t.reach||12,o.at.value.set(0,0,0),o.pet.value.set(0,0,0)}this.renderer.render(this.scene,this.camera)}aim(t,e,n,s,r,a,o){let{camera:l}=this,c=Math.cos(t.pitch);l.fov=t.fov||32,l.aspect=e/n,t.aside?l.setViewOffset(e,n,-e*t.aside[0],n*t.aside[1],e,n):l.clearViewOffset(),l.position.set(s+Math.sin(o)*c*t.dist,r+t.y+Math.sin(t.pitch)*t.dist,a+Math.cos(o)*c*t.dist),t.low!==void 0&&l.position.y<t.low&&(l.position.y=t.low),l.lookAt(s,r+t.y,a),l.updateMatrixWorld()}pet(t,e=t){if(!this.pets.has(e)){let n=new zr(this.kit,t);this.pets.set(e,n),this.scene.add(n.root)}return this.pets.get(e)}own(t,e){let n=e.model||`${t}@${e.dye||""}`;if(!this.pets.has(n)){let s={root:new Zt},{kit:r}=this;this.pets.set(n,s),this.scene.add(s.root),s.item=null;let a=Promise.resolve(e.model||r.thing(`pet-${t}`)).then(o=>{s.item=Ts(r,o,e.dye),s.root.add(s.item.root)}).catch(()=>{});r.waiting.add(a),a.finally(()=>r.waiting.delete(a))}return this.pets.get(n)}copy(t,e,n){let{kit:s,player:r}=this,{pet:a,friend:o,worn:l}=t,c=this.mini||=new As(s).shrink(),{p:h,whole:u}=t.littlePose(e),f=o.scale*t.set("pet").size;c.root.visible=!0,c.wear({skin:l.skinMap,slim:l.slim,hat:l.hatMap,headItem:l.headModel?.twin,faceItem:l.faceModel?.twin}),c.set(h),c.light(n,t.b.death>0);for(let g of[c.items.head,c.items.face])g?.tick(t.clock+e,{walk:a.walk,run:a.amount});if(c.root.scale.setScalar(f*(a.carried?1:Xe)),c.root.rotation.set(0,0,0),a.carried){if(r.body.add(c.root),a.riding){c.root.position.set(0,-11.6,-6.6),c.root.rotation.y=Math.PI;let g=this.own("mini-bag",{});g.root.visible=!0,r.body.add(g.root),g.item?.light(n,t.b.death>0)}else c.root.position.set(6.4,.4-xi.neck*f+12*xi.long*f,0);return}this.scene.add(c.root);let d=new L(0,14*Xe*f,0);c.root.rotation.set(u.tip,-vl(e,a.pyaw,a.yaw)-u.spin,0,"YXZ"),c.root.position.set(tt(e,a.px,a.x),tt(e,a.py,a.y)+(u.up-u.drop)*o.scale,tt(e,a.pz,a.z)).add(d).sub(d.clone().applyEuler(c.root.rotation))}draw(t,e,n,s,r){if(e.cars&&this.garage?.cars.length){this.drive({...e,low:.12},s,r);return}this.garage&&(this.garage.visible=!1),this.mural&&(this.mural.root.visible=!0),this.platform&&(this.platform.mesh.visible=!0);let{out:a,camera:o,player:l}=this,c=t.b,{light:h}=this,u=t.action==="fly",f=c.death<=20;a.bloom=h.bloom,a.day=h.day;let d=tt(n,c.px,c.x),g=tt(n,c.py,c.y),x=tt(n,c.pz,c.z),m=tt(n,c.pyaw,c.yaw),p=u?g:0,M=e.yaw-(u?.65:t.action==="run"?.5:0)*m,y=u?.85:0,b=d+e.x-Math.sin(m)*y,w=x+e.z+Math.cos(m)*y,R=!!this.platform&&!u&&!oy.has(t.action);this.aim(u||R?e:{...e,low:.12},s,r,b,p,w,M);let A=o.matrixWorld.elements;this.pen.look([A[12],A[13],A[14]],[A[0],A[1],A[2]],[A[4],A[5],A[6]]);let P=t.stance(n),_=t.worn;this.stand.position.set(d,g-P.drop,x),this.stand.rotation.y=-m+-P.spin,this.stand.visible=f,this.tilt.rotation.set(0,0,0),this.size.position.set(0,0,0),this.tilt.position.set(0,0,0),u?this.tilt.rotation.x=Rt((c.flown+n)**2/100,0,1)*(Math.PI/2+tt(n,c.ppitch,c.pitch)):c.death?this.tilt.rotation.z=-Math.min(1,Math.sqrt(Math.max(0,c.death+n-1)/20*1.6))*Math.PI/2:P.tip&&(this.tilt.position.y=.94,this.size.position.y=-.94,this.tilt.rotation.x=P.tip),l.wear({skin:_.skinMap,slim:_.slim,hat:_.hatMap,cape:_.capeMap,elytra:u,elytraSkin:this.kit.texture("game/elytra.png"),headItem:_.headModel,faceItem:_.faceModel,backItem:_.backModel,clock:t.clock+n});let S=t.draw01,Y=t.tool&&{id:t.look.tool,model:t.tool.model,dye:t.tool.dye,size:t.set("tool").size};l.hold(t.holds==="bow"?S<=0?"bow":S>=.9?"bow-2":S>=.65?"bow-1":"bow-0":t.holds,Y),l.fan(t.action==="wield"?Y:null,t.holds,t.clock+n),l.set(t.pose),l.light(a.day,c.death>0),l.cape.rotation.set(...t.capeSwing(n),"XZY");let J=t.fold,D=tt(n,J.px,J.x),z=tt(n,J.pz,J.z);l.wings[0].rotation.set(D,0,-z),l.wings[1].rotation.set(D,0,z);let k=t.clock+n,j={walk:c.walk-c.amount*(1-n),run:Math.min(1,tt(n,c.pamount,c.amount))};for(let I of[_.headModel,_.faceModel,_.backModel,l.inHand?.item,...l.behind?.tools.map(W=>W.item)||[]])I?.tick(k,j);this.stand.updateMatrixWorld(!0),this.names(t,d,g+(u?.6:1.8),x,n,f&&!e.bare),this.quiver(t,n,a.day),this.companions(t,n,a.day),this.mural&&t.action!=="run"&&this.mural.root.position.set(d,0,x),this.mural?.show(t.clock+n,a.day),this.hurt=c.death>0;for(let I of this.feathers.values())for(let W of Object.values(I))W.visible=!1;for(let I of this.glows.values())for(let{mesh:W}of I)W.visible=!1;for(let I of this.batches.values())I.begin();t.draw(this.pen,a,n,{head:uy(l.head)});let B=t.pet,G=B&&!B.carried&&t.friend?.move==="ground",$=[d,x,f?Rt(1-g,0,1):0],Z=G?[tt(n,B.px,B.x),tt(n,B.pz,B.z),1]:[0,0,0];this.platform&&this.platform.show({raised:R,x:d,z:x,yaw:c.yaw,shade:$,pet:Z,light:h.day,tone:h.floor,time:(t.clock+n)/20,pen:this.pen,out:a});for(let I of this.batches.values())I.end();if(this.scenery?.show({yaw:M,base:e.base??e.yaw,flying:u,x:d,y:g,z:x,eye:o.position}),this.floor){this.ground+=((u||R?0:1)-this.ground)*(this.scenery?1:.2),this.floor.visible=this.ground>.01,this.floor.position.set(d,0,x);let I=this.floor.material.uniforms;I.there.value=this.ground,I.light.value.set(...h.floor),I.reach.value=this.patch||e.reach||6.5,I.at.value.set(...$),I.pet.value.set(...Z)}this.renderer.render(this.scene,o)}names(t,e,n,s,r,a){let{label:o,camera:l}=this,c=t.worn.name||"Player";if(o.mesh.visible=a&&!!(t.nick||t.worn.named),!o.mesh.visible)return;let h=(t.clock+r)/20;o.mesh.visible=o.write(c,t.nick?Pu(t.nick,c.length,h*t.set("nick").speed,t.hue("nick")):Array(c.length).fill(16777215)),o.mesh.position.set(e,n+.4+El(t),s),o.mesh.quaternion.copy(l.quaternion)}quiver(t,e,n){if(t.action==="shoot"&&!this.butt&&(this.butt=hy(this.kit),this.scene.add(this.butt.root)),this.butt){let s=t.butt;this.butt.root.visible=t.action==="shoot",this.butt.root.position.set(s.x,0,s.z),this.butt.root.rotation.y=-t.b.yaw,this.butt.light(n)}for(let s of this.arrows)s.root.visible=!1;t.shots.forEach((s,r)=>{this.arrows[r]||(this.arrows[r]=new Nr(this.kit),this.scene.add(this.arrows[r].root)),this.arrows[r].aim(tt(e,s.px??s.x,s.x),tt(e,s.py??s.y,s.y),tt(e,s.pz??s.z,s.z),s.vx,s.vy,s.vz,n)})}companions(t,e,n){for(let o of this.pets.values())o.root.visible=!1;this.mini&&(this.mini.root.visible=!1);let s=t.pet,r=t.friend,a=t.b;if(s&&r?.kind==="mini"&&this.copy(t,e,n),s&&r?.kind==="boxes"){let{root:o,item:l}=this.own(s.id,r),c=Math.min(1,tt(e,s.pamount,s.amount)),h=s.age+e;o.visible=!0,o.scale.setScalar((r.scale||1)*t.set("pet").size*(s.carried&&r.move==="ground"?.7:1)/16),o.position.set(tt(e,s.px,s.x),tt(e,s.py,s.y),tt(e,s.pz,s.z)),o.rotation.y=-vl(e,s.pyaw,s.yaw),l?.tick(h,{walk:s.walk-s.amount*(1-e),run:c,look:Math.sin(h*.045)*.45*(1-c)}),l?.light(n)}if(s&&r?.kind==="mob"){let o=this.pet(s.id),{hop:l,scale:c=1,up:h=0}=o.data,u=Math.min(1,tt(e,s.pamount,s.amount)),f=s.age+e,d=(r.scale||1)*t.set("pet").size*(s.carried&&r.move==="ground"?.7:1);o.root.visible=!0,o.root.scale.setScalar(d*c/16),o.root.position.set(tt(e,s.px,s.x),tt(e,s.py,s.y)+h*d+(l&&!s.carried?Math.abs(Math.sin(f*l[1]))*l[0]/16*d*Math.max(l[2],u):0),tt(e,s.pz,s.z)),o.root.rotation.y=-vl(e,s.pyaw,s.yaw),o.set(s.walk-s.amount*(1-e),u,f,Math.sin(f*.045)*.45*(1-u)),o.light(n)}if(t.action==="hit"){let o=t.target,l=this.pet("creeper","foe"),c=t.clock-(t.struck??-99)+e,h=c<12?Math.sin(c/12*Math.PI)*.16:0;l.root.visible=!0,l.root.scale.setScalar(1/16),l.root.position.set(o.x-Math.sin(a.yaw)*h,h*.5,o.z+Math.cos(a.yaw)*h),l.root.rotation.y=-a.yaw+Math.PI,l.set(0,0,t.clock),l.light(n,c<10?1:0)}}async prepare(t,e,n,s){let r=new Promise(a=>setTimeout(a,7e3));for(let a=0;a<4;a++){if(this.draw(t,e,1,n,s),!this.kit.waiting.size)return;await Promise.race([this.kit.settled(),r])}}resize(t,e,n=1){this.renderer.setPixelRatio(n),this.renderer.setSize(t,e,!1)}dispose(){for(let t of this.batches.values())t.mesh.geometry.dispose(),t.material.dispose();this.photos?.dispose(),this.garage?.dispose(),this.renderer.dispose()}};function hy(i){let t=[[0,0],[0,1],[1,1],[1,0]],e=([c,h],[u,f])=>({uv:t,pos:[[c,16,h],[c,0,h],[u,0,f],[u,16,f]]}),n=[-8,-8],s=[-8,8],r=[8,8],a=[8,-8],o=(c,h)=>({map:i.texture(`game/held/${c}.png`),frames:1,ticks:1,blend:!1,quads:h}),l=new Pn([o("target",[e(s,r),e(r,a),e(a,n),e(n,s)]),o("target-top",[{uv:t,pos:[[-8,16,-8],[-8,16,8],[8,16,8],[8,16,-8]]}])]);return l.root.scale.setScalar(1/16),l}function vl(i,t,e){let n=(e-t)%Ut;return n>Math.PI&&(n-=Ut),n<-Math.PI&&(n+=Ut),t+n*i}function uy(i){let t=i.matrixWorld.elements;return e=>[t[0]*e[0]+t[4]*e[1]+t[8]*e[2]+t[12],t[1]*e[0]+t[5]*e[1]+t[9]*e[2]+t[13],t[2]*e[0]+t[6]*e[1]+t[10]*e[2]+t[14]]}var Sl=()=>document.createElement("canvas"),Uu=i=>{let t=Sl();return Hh(t,i),t},bl={skin:"skinMap",cape:"capeMap",hat:"hatMap",headItem:"headModel",faceItem:"faceModel",backItem:"backModel"};function fy(i,t){let e=Lu(t);if(!e)return i.texture(t,{key:"cape",change:s=>{let r=Sl();return Gh(r,s),r}});let n=i.texture(e.src,{key:"film"});return n.userData.film={frames:e.frames,ticks:e.ticks},n}async function Ou(i,{skin:t,cape:e,hat:n,headItem:s,faceItem:r,backItem:a}){let o={};return t&&(o.skinMap=i.texture(t,{key:"skin",change:Uu}),await o.skinMap.userData.wait,o.skinMap.userData.failed&&(o.skinMap=i.texture(new URL("../game/armor/steve.png",new URL(i.base,location.href)).href,{key:"skin",change:Uu}))),e!==void 0&&(o.capeMap=e?fy(i,e):null),n!==void 0&&(o.hatMap=n?i.texture(n,{key:"hat",change:l=>{let c=Sl(),h=l.width/64;return c.width=c.height=l.width,c.getContext("2d").drawImage(l,32*h,0,32*h,16*h,32*h,0,32*h,16*h),c}}):null),await Promise.all([["headItem",s],["faceItem",r],["backItem",a]].map(async([l,c])=>{c!==void 0&&(o[bl[l]]=c?await dy(i,c).catch(()=>null):null)})),o}var fa=new Map;async function dy(i,t){if(typeof t=="object")return Ts(i,t);if(!/^\/cosmetics\/models\/[0-9a-f]{64}\.json$/.test(t))throw new Error("item model address");if(!fa.has(t)){let e=fetch(i.url(t),{credentials:"omit"}).then(n=>{if(!n.ok)throw new Error(`item model ${n.status}`);return n.json()});e.catch(()=>fa.delete(t)),fa.set(t,e)}return Ts(i,await fa.get(t))}var Ml={body:{yaw:24,pitch:7,dist:4.6,y:1,turn:12},wings:{yaw:158,pitch:9,dist:4.5,y:1.12,turn:22},halo:{yaw:24,pitch:13,dist:2.5,y:1.78,turn:16},aura:{yaw:18,pitch:8,dist:4.9,y:1.02,turn:10},trail:{yaw:150,pitch:15,dist:5,y:.7,z:-.7,turn:6},glide:{yaw:158,pitch:24,dist:6.6,y:.1,turn:10},elytra:{yaw:166,pitch:42,dist:4.3,y:.1,turn:14},cape:{yaw:156,pitch:7,dist:4.1,y:1,turn:18},hat:{yaw:26,pitch:8,dist:2.7,y:1.72,turn:20},face:{yaw:18,pitch:3,dist:2.2,y:1.62,turn:24},back:{yaw:156,pitch:8,dist:4.4,y:1.05,turn:18},effect:{yaw:18,pitch:8,dist:4.9,y:1.02,turn:10},death:{yaw:24,pitch:13,dist:6.2,y:1.05,turn:8},hit:{yaw:-62,pitch:9,dist:4.6,y:.95,z:.65,turn:8},swing:{yaw:40,pitch:20,dist:5,y:1.05,z:.3,turn:8},arrow:{yaw:-52,pitch:13,dist:7.6,y:.95,z:2.65,turn:7,reach:10},jump:{yaw:22,pitch:17,dist:6.6,y:1.25,turn:10},nick:{yaw:14,pitch:3,dist:3.4,y:1.82,turn:12},emote:{yaw:16,pitch:7,dist:4.7,y:1,turn:10},graffiti:{yaw:13,pitch:5,dist:5.4,x:.5,y:1.35,turn:8},pet:{yaw:-10,pitch:10,x:-.72,z:-.35,turn:14},tool:{yaw:10,pitch:4,dist:4,x:.08,y:1.46,turn:14},car:{yaw:38,pitch:9,dist:9,y:.72,turn:9,reach:12}},mn=Math.tan(Wt(16)),Nu=(i,t)=>i==="trail"&&!!(t?.ribbon||t?.tips?.length)&&(!t.steps?.length||t.view?.act==="fly");function pa(i,t,e,{name:n="",size:s=1,base:r=null}={}){let a=e&&typeof e=="object"?e:i.looks[t]?.[e],o={...Ml[Nu(t,a)?"glide":t]||Ml.body,...r,...a?.view};if(t==="pet"){let c=a||{},h=c.kind==="mob"?i.game.pets[e]:null,u=(c.scale||1)*(h?.scale||1),f=h?h.height*u:c.high||.5,d=h?h.width*u:c.wide||.5,g=c.move==="fly"?h?1.45+(h.low+(h.up||0))*u:1.4:c.move==="shoulder"?1.42:0;o.dist=Rt(Math.max(f,d*.6)*3.3,1.7,3.4),o.y=g+f*.5,c.move==="shoulder"&&Object.assign(o,{x:.3,z:0,yaw:20}),c.move==="back"&&Object.assign(o,{...Ml.back,x:0,z:0,y:1.25,dist:3.1})}let l=t==="wings"?ku(a,s):t==="nick"?[...n].length*.098:0;return{yaw:Wt(o.yaw),pitch:Wt(o.pitch),dist:o.dist,x:o.x||0,y:o.y,z:o.z||0,turn:Wt(o.turn),reach:o.reach||0,need:l/(mn*o.dist),bare:t==="hat"||t==="face"||t==="halo"||t==="car",cars:t==="car"}}var Fu=i=>i.cars||[{file:i.file,paint:i.paint}],zu=(i,t)=>({...i,need:t.half/(mn*i.dist),dist:i.dist*(t.cars.length>1?1.15:1)}),ku=(i,t=1)=>Math.max(0,...(i?.pairs||[]).map(e=>e.span))*t*1.05+.16,Bu=2.44,El=i=>Math.max(i.halo?.26*Math.max(1,i.set("halo").size):0,Rt((24+(i.worn.headModel?.reach.top||0))*Xe-2.06,0,1.2));function Vu(i,t,e,n=0){if(n&&!i.bare&&i.y>.5){let h=i.y-i.dist*mn;i.y+i.dist*mn<n&&(i={...i,y:(n+h)/2,dist:(n-h)/2/mn})}let s=t==="hat"||t==="face"||t==="halo",r=[e.headModel,e.faceModel,s?null:e.backModel].filter(Boolean);if(!r.length||!s&&t!=="back"&&t!=="body")return i;let a=(26+Math.max(...r.map(h=>h.reach.top)))*Xe,o=s?1.1:t==="back"?Math.min(.35,(22+Math.min(...r.map(h=>h.reach.bottom)))*Xe):-.2,l=Math.max(...r.map(h=>h.reach.radius))*Xe*(s?.95:.8),c=Math.max((a-o)/2,l);return a<=i.y+i.dist*mn&&c<=i.dist*mn?i:{...i,y:Math.max(i.y,(a+o)/2),dist:Math.max(i.dist,c/mn*1.04)}}var Al=(i,t)=>Nu(i,t)?"fly":{trail:"run",elytra:"fly",death:"die",hit:"hit",swing:"swing",arrow:"shoot",jump:"jump",emote:"emote",tool:"wield"}[i]||"stand",Bs=50,ma=class{constructor(){this.left=0,this.at=0}run(t,e,n=8){for(this.at&&(this.left+=Math.min(e-this.at,Bs*n)),this.at=e;this.left>=Bs;)t.tick(),this.left-=Bs;return this.left/Bs}},Hu=matchMedia("(prefers-reduced-motion: reduce)"),ga=class{constructor(t,e,n={}){Object.assign(this,{kit:t,canvas:e,options:n}),this.world=new da(t,e,{backdrop:n.backdrop!==!1,clear:n.clear,patch:n.patch}),this.world.go(n.place,n.hour||"evening"),this.show=new Fs(t),this.clock=new ma,this.pitch=(n.pitch||[-12,72]).map(Wt),this.part=n.part||"body",this.home=pa(t,this.part,"",{base:n.views?.[this.part]}),this.view={...this.home,base:this.home.yaw},this.goal={...this.home,base:this.home.yaw},this.shown=!0,this.pointers=new Map,this.watch(),this.fit(),this.ready=this.wear(n.wear||{}).then(()=>this.start())}get still(){return Hu.matches||!!this.options.still?.()}get playing(){return!!this.acts||!this.still}get turning(){return this.turns}set turning(t){this.turns=t,t&&this.run?.wake()}async wear(t){let e=this.asked||={},n={},s={},r={};for(let[o,l]of Object.entries(t))o in bl?(s[o]=l,n[o]=e[o]=(e[o]||0)+1):r[o]=l;this.show.wear(r),typeof r.look?.wings=="object"&&this.world.forget(this.show.wings?.pairs||[]),this.run&&!this.playing&&r.look&&this.show.warm(24),this.run&&this.paint();let a=await Ou(this.kit,s);await Promise.all(Object.values(a).map(o=>o?.userData?.wait));for(let o of Object.keys(n))n[o]!==e[o]&&delete a[bl[o]];if(this.show.wear(a),a.headModel||a.faceModel||a.backModel||r.look){let{y:o,dist:l,need:c}=this.framed();Object.assign(this.goal,{y:o,need:c,dist:Math.max(l,this.goal.dist)}),this.turning=!0}this.run&&this.paint()}async start(){this.dead||(Object.assign(this.view,this.goal),this.show.warm(30),await this.world.prepare(this.show,this.view,this.width||300,this.height||300),this.run=new zs(t=>{let e=!this.shown||document.hidden||ks(this.canvas);if((e||!this.playing)&&(this.clock.at=0),e||!this.playing&&!this.turning)return!1;t-(this.drawn||0)<(this.options.pace?.()||0)-4||(this.drawn=t,this.paint(t))}),this.paint(),this.run.wake(),this.canvas.dataset.ready="")}paint(t=performance.now()){if(this.dead||!this.width)return;let e=this.playing?this.clock.run(this.show,t):1,n=this.view,s=this.goal,r=Rt(t-(this.painted||t),0,100),a=n.cars&&this.world.garage.move(r/1e3);this.round&&(s.yaw+=r/this.round*Ut),this.painted=t;let o=0;for(let f of["yaw","pitch","dist","x","y","z","need","base"]){let d=s[f]-n[f];n[f]+=d*.16,o=Math.max(o,Math.abs(d))}this.turning=o>.002||!!a;let l=this.options.aside?.(),[c,,h]=l||[0,0,1],u=Math.max(1,Math.max(.74,n.need)/(this.width*(1-2*c)/(this.height*h)))/h;this.world.draw(this.show,{...n,dist:n.dist*u,aside:l},e,this.width,this.height),this.once&&this.show.since>this.once&&(this.once=0,this.act("stand")),this.options.onframe?.(this)}act(t,e){this.show.act(t,e);let n=t==="emote"?this.kit.looks.emote[e]:null;this.once=t==="die"?0:n?.ticks?n.ticks+4:0,t==="die"&&this.show.act("die"),this.playing||(this.clock.at=0),this.acts=t!=="stand",this.playing||this.show.warm(24),this.turning=!0,this.options.onact?.(t,e)}framed(){if(this.home.cars)return zu(this.home,this.world.garage);let t={...Vu(this.home,this.part,this.show.worn,this.show.nick||this.show.worn.named?Bu+El(this.show):0)},{wings:e}=this.show;if(!e?.pairs)return t;let n=ku(e,this.show.set("wings").size),s={wings:1,body:.94,aura:.9,effect:.9,trail:.9,jump:.9,emote:.9,cape:.8,back:.8}[this.part];return s&&(t.need=Math.max(this.part==="wings"?0:t.need,n*s/(mn*t.dist))),this.part==="pet"&&Object.assign(t,{x:0,z:0,y:Math.max(t.y,1.05),dist:Math.max(t.dist,3.7),need:n*.8/(mn*3.7)}),t}look(t,e,n){t!=="car"&&(this.parking=this.parked=null),this.part=t,this.home={...pa(this.kit,t,e,{name:this.show.worn.name,size:this.show.set(t).size,base:this.options.views?.[t]}),...n},this.world.spray(t==="graffiti"?this.kit.looks.graffiti?.[e]:null);let s=this.framed();for(;s.yaw-this.view.yaw>Math.PI;)s.yaw-=Ut;for(;s.yaw-this.view.yaw<-Math.PI;)s.yaw+=Ut;s.base=s.yaw,this.view.base+=Math.round((this.view.yaw-this.view.base)/Ut)*Ut,Object.assign(this.view,{reach:s.reach,bare:s.bare,cars:s.cars}),this.goal=s,this.turning=!0,this.options.onlook?.(t,this.parked)}async park(t){let e=this.parking={};await this.world.park(Fu(t)),!(this.parking!==e||this.dead)&&(this.parked=t,this.look("car",t.id),this.act("stand"))}go(t,e){this.world.go(t,e),this.paint(),this.kit.settled().then(()=>this.paint())}turn(t,e=0){this.goal.yaw+=t,this.goal.pitch=Rt(this.goal.pitch+e,...this.pitch),this.turning=!0}zoom(t){this.goal.dist=Rt(this.goal.dist*t,this.view.cars?4.5:1.6,this.view.cars?15:11),this.turning=!0}fit(){let t=this.canvas.getBoundingClientRect(),e=Math.round(t.width),n=Math.round(t.height);!e||!n||e===this.width&&n===this.height||(this.width=e,this.height=n,this.world.resize(e,n,Math.min(2,devicePixelRatio||1)),this.paint())}watch(){let{canvas:t}=this;this.resizer=new ResizeObserver(()=>this.fit()),this.resizer.observe(t),this.seer=new IntersectionObserver(s=>{(this.shown=s.at(-1).isIntersecting)&&this.run?.wake()}),this.seer.observe(t);let e=(s,r,a)=>t.addEventListener(s,r,a);e("pointerdown",s=>{this.pointers.set(s.pointerId,[s.clientX,s.clientY]),t.setPointerCapture?.(s.pointerId),t.classList.add("is-held")}),e("pointermove",s=>{let r=this.pointers.get(s.pointerId);if(!r){this.watchPointer(s);return}let a=[s.clientX,s.clientY];if(this.pointers.size===1)this.turn((r[0]-a[0])*.011,s.pointerType==="touch"?0:(a[1]-r[1])*.008);else{let o=[...this.pointers].find(([l])=>l!==s.pointerId)?.[1];o&&this.zoom(Math.hypot(r[0]-o[0],r[1]-o[1])/Math.max(20,Math.hypot(a[0]-o[0],a[1]-o[1])))}this.pointers.set(s.pointerId,a)});let n=s=>{this.pointers.delete(s.pointerId),this.pointers.size||t.classList.remove("is-held")};e("pointerup",n),e("pointercancel",n),e("pointerleave",()=>{this.show.gaze.wantYaw=this.show.gaze.wantPitch=0}),e("wheel",s=>{!this.options.wheel&&!s.ctrlKey&&!s.metaKey&&document.activeElement!==t||(s.preventDefault(),this.zoom(s.deltaY>0?1.1:.91))},{passive:!1}),e("keydown",s=>{let r={ArrowLeft:()=>this.turn(-.35),ArrowRight:()=>this.turn(.35),ArrowUp:()=>this.turn(0,.15),ArrowDown:()=>this.turn(0,-.15),"+":()=>this.zoom(.85),"=":()=>this.zoom(.85),"-":()=>this.zoom(1.18)}[s.key];r&&(s.preventDefault(),r())})}watchPointer(t){let e=this.canvas.getBoundingClientRect(),n=(t.clientX-e.left)/e.width*2-1,s=(t.clientY-e.top)/e.height*2-1,r=this.show.gaze;if(Math.cos(this.view.yaw+this.show.b.yaw)<.1){r.wantYaw=r.wantPitch=0;return}r.wantYaw=Rt(-(n*.8+Math.sin(this.view.yaw)*.55),-.9,.9),r.wantPitch=Rt(s*.45+.05,-.5,.5)}dispose(){this.dead=!0,this.run?.stop(),this.resizer.disconnect(),this.seer.disconnect(),this.world.dispose()}},py={halo:50,aura:70,effect:70,trail:44,elytra:40,death:15,emote:14,hit:11,swing:10,arrow:31,jump:4,tool:8},my=(i,t,e)=>i.looks[t]?.[e]?.view?.at??py[t]??60,Du=matchMedia("(hover: none)"),wl=class{constructor(){Object.assign(this,{ease:0,beat:16,at:0,next:0,rest:3e3})}follow(t,e){let n=t-this.at;if(this.at=t,n>500){this.beat=16;return}this.beat+=(n-this.beat)*.1,!(t<this.next)&&(this.beat>24?(this.ease>>=1,this.next=t+this.rest,this.rest*=2,this.beat=16):this.ease<e?(this.ease++,this.next=t+300):this.ease=e)}},xa=class{constructor(t,{wear:e={},place:n="lake",hour:s="evening",still:r,hidden:a}={}){Object.assign(this,{kit:t,base:e,hidden:a,usual:{place:n,hour:s}}),this.calm=()=>Hu.matches||!!r?.(),this.canvas=document.createElement("canvas"),this.world=new da(t,this.canvas,{soft:!0}),this.world.go(n,s),this.width=this.height=0,this.tiles=new Set,this.pace=new wl,this.scrolled=this.ordered=0,this.seer=new IntersectionObserver(o=>{this.ordered=0;for(let l of o){let c=l.target.liveTile;c&&(c.shown=l.isIntersecting)}this.run.wake()},{rootMargin:"80px"}),this.scroll=()=>{this.scrolled=performance.now(),this.ordered=0},addEventListener("scroll",this.scroll,{capture:!0,passive:!0}),this.run=new zs(o=>this.round(o)),this.run.wake()}add(t,e){let{part:n="body",id:s="",wear:r={},look:a={}}=e,o=t.liveTile={canvas:t,what:e,part:n,id:s,look:a,wear:r,shown:!1,last:0,clock:new ma,pen:t.getContext("2d"),show:null,hover:!1,order:0};o.bare=!t.parentElement?.querySelector("img:not(.is-flat)");let l=t.closest("label, a, button, article, .live-host")||t;return l.addEventListener("pointerenter",()=>{o.hover=!0,this.run.wake()}),l.addEventListener("pointerleave",()=>{o.hover=!1}),l.addEventListener("focusin",()=>{o.hover=!0,this.run.wake()}),l.addEventListener("focusout",()=>{o.hover=!1}),this.tiles.add(o),this.seer.observe(t),o}remove(t){let e=t.liveTile;e&&(this.seer.unobserve(t),this.tiles.delete(e),delete t.liveTile)}change({wear:t,look:e}){t&&Object.assign(this.base,t);for(let n of this.tiles)e&&Object.assign(n.look,e),n.show&&this.put(n)}async put(t){if(t.part==="car"){await this.world.park(Fu(t.what)),this.parked=t,t.view=zu(pa(this.kit,"car",t.id),this.world.garage);return}let e={...this.base,...t.wear},n=await Ou(this.kit,e),s={hat:"hatMap",cape:"capeMap"}[t.part];if(!t.show)return;t.missing=!!s&&!!n[s]?.userData.failed;let r={color:this.base.color,...t.look};t.id&&this.kit.looks[t.part]&&t.part!=="emote"&&t.part!=="effect"&&(r[t.part]=t.id),t.show.wear({...e,...n,look:Object.fromEntries(Object.entries(r).filter(([,o])=>o!=null)),effect:t.part==="effect"?e.effect||{type:t.id,color:this.base.color,density:1}:e.effect||null});let a=t.part==="body"&&t.show.nick?Bu+El(t.show):0;t.view={...Vu(pa(this.kit,t.part,t.id||r[t.part],{name:e.name}),t.part,n,a),...t.what.view},t.still=!1,this.run.wake()}dress(t){this.dressing=t,this.prepare(t).catch(e=>{t.failed=!0,console.warn("live picture",e)}).finally(()=>{let e=()=>{this.dressing===t&&(this.dressing=null)};t.hover?e():(window.requestIdleCallback||setTimeout)(e,{timeout:200})})}go({place:t,hour:e}){let{scenery:n}=this.world,s=t?{place:t,hour:e}:this.usual;(n.place!==s.place||n.hour!==s.hour)&&this.world.go(s.place,s.hour)}async prepare(t){let e=t.show=new Fs(this.kit);await this.put(t),this.go(t.what),e.act(t.what.act||Al(t.part,e[t.part]),t.part==="emote"?t.id:t.what.emote),e.warm(t.what.at??my(this.kit,t.part,t.id)),await this.world.prepare(e,t.view,this.width||300,this.height||200),t.ready=!0,this.run.wake()}async picture(t,e,n){let{part:s="body",id:r="",wear:a={},look:o={}}=t,l={what:t,part:s,id:r,look:o,wear:a};if(s==="graffiti"){let h=Object.assign(document.createElement("canvas"),{width:e,height:n});return _l(h.getContext("2d"),await yl(this.kit),this.kit.looks.graffiti[r],0,e,n),h}(e>this.width||n>this.height)&&(this.width=Math.max(e,this.width),this.height=Math.max(n,this.height),this.world.resize(this.width,this.height)),await this.prepare(l),this.world.renderer.setViewport(0,0,e,n),this.go(t),this.world.draw(l.show,{...l.view,dist:l.view.dist*Math.max(1,Math.max(.8,l.view.need||0)/(e/n))},1,e,n);let c=document.createElement("canvas");return c.width=e,c.height=n,c.getContext("2d").drawImage(this.canvas,0,this.height-n,e,n,0,0,e,n),c}arrange(t,e){if(e-this.ordered<700)return;this.ordered=e;let n=innerWidth/2,s=innerHeight/2;for(let r of t){let a=r.canvas.getBoundingClientRect();r.order=Math.hypot((a.left+a.right)/2-n,((a.top+a.bottom)/2-s)*2)}}round(t){if(document.hidden)return!1;let e=[],n=[];for(let h of this.tiles)h.under=ks(h.canvas),h.shown&&!h.failed&&!(h.under&&(h.seen||!h.bare))&&!this.hidden?.(h)?(h.part==="graffiti"?n:e).push(h):h.clock.at=0;let s=t-this.scrolled<180;for(let h of n)(!s||!h.seen)&&this.spray(h,t,this.calm());if(!e.length)return!!n.length;s?this.pace.at=0:this.pace.follow(t,Du.matches?3:24),this.arrange(e,t),e.sort((h,u)=>u.hover-h.hover||h.order-u.order);let r=this.calm()||s?0:this.pace.ease,a=[],o=null,l=!1;if(e.forEach((h,u)=>{let f=!h.under&&(h.hover||u<r);f?l=!0:h.clock.at=0,!(h.part==="car"&&!h.hover&&(h.still||!h.bare))&&(!f&&(h.still||!h.bare)||(h.show?h.ready&&t-h.last>=(h.hover?14:30)&&a.push(h):o||=h))}),o&&!s&&(!this.dressing||o.hover&&!this.dressing.hover)&&this.dress(o),!l&&!a.length&&!o&&!n.length&&!s&&(this.calm()||t<this.pace.next))return this.pace.at=0,!1;a.sort((h,u)=>u.hover-h.hover||h.last-u.last);let c=performance.now();for(let h of a)if(this.paint(h,t),performance.now()-c>7)break}fit(t){let e=Math.min(Du.matches?1.5:2,devicePixelRatio||1),n=t.getBoundingClientRect(),s=Math.round(n.width*e),r=Math.round(n.height*e);return s&&r&&(t.width!==s||t.height!==r)&&(t.width=s,t.height=r),[s,r]}seen(t){t.seen||(t.seen=!0,t.canvas.dataset.ready="",t.canvas.dispatchEvent(new Event("live",{bubbles:!0})))}spray(t,e,n){let s=this.kit.looks.graffiti?.[t.id],{canvas:r}=t;if(!s)return;let a=n&&!t.hover?0:xl(s,e/Bs);if(a===t.frame&&e-t.last<400)return;if(t.last=e,!this.paints){yl(this.kit).then(u=>{this.paints=u},()=>{});return}let{width:o,height:l}=r,[c,h]=this.fit(r);!c||!h||a===t.frame&&c===o&&h===l||(t.frame=a,_l(t.pen,this.paints,s,a,c,h),this.seen(t))}paint(t,e){let[n,s]=this.fit(t.canvas);if(!n||!s)return;if((n>this.width||s>this.height)&&(this.width=Math.max(n,this.width),this.height=Math.max(s,this.height),this.world.resize(this.width,this.height)),t.last=e,t.part==="car"&&this.parked!==t){this.parks||(this.parks=this.put(t).catch(()=>{}).finally(()=>{this.parks=null}));return}let r=t.clock.run(t.show,e),a=t.view,o=Math.sin(t.show.clock*.02+r*.02)*a.turn;this.world.renderer.setViewport(0,0,n,s),this.go(t.what);let l=Math.max(1,Math.max(.8,a.need||0)/(n/s));this.world.draw(t.show,{...a,base:a.yaw,yaw:a.yaw+o,dist:a.dist*l},r,n,s),t.pen.drawImage(this.canvas,0,this.height-s,n,s,0,0,n,s),t.still=!0,this.seen(t)}dispose(){this.dead=!0,this.run.stop(),removeEventListener("scroll",this.scroll,{capture:!0}),this.seer.disconnect(),this.world.dispose()}};var Gu={cape:"backItem",backItem:"cape",hat:"headItem",headItem:"hat"},Wu={cape:["cape","backItem"],hat:["hat","headItem"],face:["faceItem"],effect:["effect"]},gy={cape:null,hat:null,headItem:null,faceItem:null,backItem:null,effect:null},Xu={stand:"body",run:"trail",fly:"glide",jump:"jump",hit:"hit",swing:"swing",shoot:"arrow",die:"death"},qu={low:.25,medium:.6,high:1},Tl=i=>({back:"cape",body:"kit"})[i.part]||i.part;function Yu(i,t,e,n){let s=String(i||"").split(";").filter(Boolean),r=s.findIndex(l=>l.startsWith(`${t}=`)),a=(r<0?"":s[r].slice(t.length+1)).split(",").filter(l=>l&&!l.startsWith(`${e}:`));n&&a.push(`${e}:${n}`);let o=s.filter((l,c)=>c!==r);return a.length&&o.splice(r<0?o.length:r,0,`${t}=${a.join(",")}`),o.join(";")}var $u=(i,t={})=>Object.entries(t).reduce((e,[n,s])=>Yu(e,n,...s.split(":")),i);function Rl(i){let t={...i.look,...i.tunes&&{tune:$u(i.look?.tune,i.tunes)}};return i.definition?{...i,id:"",look:{...t,[i.part]:i.definition}}:i.tunes?{...i,look:t}:i}var Cl=i=>i.part==="emote"||i.part==="graffiti"||i.part==="car",xy=(i,t)=>!Cl({part:t})&&t!=="effect"&&!!i?.looks[t];function Zu(i,t,e=new Map){let n={...gy,...t,look:{...t.look}};for(let{live:s}of e.values()){for(let[r,a]of Object.entries(s.wear||{}))n[r]=a,a&&Gu[r]&&(n[Gu[r]]=null);for(let[r,a]of Object.entries({...s.look,...xy(i,s.part)&&{[s.part]:s.definition||s.id}}))n.look[r]!==a&&typeof n.look.tune=="string"&&(n.look.tune=Yu(n.look.tune,r,"dye","")),n.look[r]=a;s.tunes&&typeof(n.look.tune||="")=="string"&&(n.look.tune=$u(n.look.tune,s.tunes))}return n}function Ju(i,t,e={}){let n=Tl(t);n==="kit"?i.clear():i.delete("kit"),i.set(n,{live:t,...e})}function ju(i,t){let e={...i,look:{...i.look}};if(Wu[t])for(let n of Wu[t])e[n]=null;else e.look[t]="off";return e}var yy=(i,t)=>i===t||!i?.elements&&!t?.elements&&JSON.stringify(i??null)===JSON.stringify(t??null),ya=(i,t={})=>Object.fromEntries(Object.entries(i).filter(([e,n])=>!yy(n,t[e])));var _y={doors:"\u0414\u0432\u0435\u0440\u0438",bonnet:"\u041A\u0430\u043F\u043E\u0442",boot:"\u0411\u0430\u0433\u0430\u0436\u043D\u0438\u043A",lamps:"\u0424\u0430\u0440\u044B"},Pl=(i,t={})=>Object.assign(document.createElement("button"),{type:"button",textContent:i,...t}),_a=class{constructor(t,e=""){this.acts=t,this.back=e,this.root=document.createElement("div"),this.root.className="car-bar",this.root.hidden=!0,t.after(this.root)}show(t,e,n){if(this.root.hidden=!e,this.acts.hidden=!!e,!e)return;let{garage:s}=t.world,r=document.createElement("div");r.className="stage-acts car-moves",r.setAttribute("role","group"),r.setAttribute("aria-label","\u0427\u0442\u043E \u0441\u0434\u0435\u043B\u0430\u0442\u044C \u0441 \u043C\u0430\u0448\u0438\u043D\u043E\u0439");for(let o of s.moves){let l=Pl(_y[o]);l.setAttribute("aria-pressed",String(s.open.has(o))),l.addEventListener("click",()=>{l.setAttribute("aria-pressed",String(s.toggle(o))),t.turning=!0}),r.append(l)}let a=Pl("\u041F\u0435\u0440\u0441\u043E\u043D\u0430\u0436",{className:"car-back"});this.back&&(a.setAttribute("aria-label",a.title=a.textContent),a.innerHTML=this.back),a.addEventListener("click",()=>{t.look("body"),t.act("stand")}),r.append(a),this.root.replaceChildren(r,...this.paints(t,e,n))}paints(t,e,n){if(!(e.paints?.length>1))return[];let s=document.createElement("div"),r=document.createElement("span");s.className="car-paints",s.setAttribute("role","group"),s.setAttribute("aria-label","\u041A\u0440\u0430\u0441\u043A\u0430"),r.className="car-paint";let a=t.world.garage.cars[0].head.paint,o=e.paints.map(({title:h,paint:u})=>{let f=Pl("",{title:h});return f.setAttribute("aria-label",h),f.style.setProperty("--c",n(a,u)),f.addEventListener("click",()=>l(f,u,h)),f}),l=(h,u,f)=>{for(let d of o)d.setAttribute("aria-pressed",String(d===h));r.textContent=f,t.world.garage.paint(u),t.turning=!0},c=Math.max(0,e.paints.findIndex(h=>h.paint===(e.paint||"")));return o.forEach((h,u)=>h.setAttribute("aria-pressed",String(u===c))),r.textContent=e.paints[c].title,s.append(...o,r),[s]}};function Ku(i){let t=!1,e=0,n=0,s=r=>{let a=window.mcBeat||0;if(r>a&&r-a<26){n=requestAnimationFrame(s);return}window.mcBeat=r,e=setTimeout(()=>{n=requestAnimationFrame(s)},21),i(r)};return{get on(){return t},start(){t||(t=!0,n=requestAnimationFrame(s))},stop(){t=!1,clearTimeout(e),cancelAnimationFrame(n)}}}var sf=matchMedia("(prefers-reduced-motion: reduce)"),vy=()=>Math.min(window.devicePixelRatio||1,2),Ma={common:{picture:"normal",glow:"#ffd27a"},rare:{picture:"copper_oxidized",glow:"#78bdff"},epic:{picture:"christmas",glow:"#cf98ff"},legendary:{picture:"copper",glow:"#ffd44d"},mythic:{picture:"ender",glow:"#ff82d6"}},My=i=>Ma[i.dataset.chest]?i.dataset.chest:"common",by=i=>[1,3,5].map(t=>parseInt(i.slice(t,t+2),16)),rf="/static/looks/game/chest/",af=i=>{rf=i};function wy(i,[t,e,n],[s,r,a],o,l){let c=s-t,h=r-e,u=a-n,f=(d,g,x,m,p,M)=>{let y=[[p,m],[x,m],[x,M],[p,M]];for(let b of[0,1,2,0,2,3])i.pos.push(...d[b].map(w=>w/16)),i.nor.push(...g),i.uv.push(y[b][0]/64,y[b][1]/64)};f([[s,e,a],[t,e,a],[t,e,n],[s,e,n]],[0,-1,0],o+u,l,o+u+c,l+u),f([[s,r,n],[t,r,n],[t,r,a],[s,r,a]],[0,1,0],o+u+c,l+u,o+u+2*c,l),f([[t,e,n],[t,e,a],[t,r,a],[t,r,n]],[-1,0,0],o,l+u,o+u,l+u+h),f([[s,e,n],[t,e,n],[t,r,n],[s,r,n]],[0,0,-1],o+u,l+u,o+u+c,l+u+h),f([[s,e,a],[s,e,n],[s,r,n],[s,r,a]],[1,0,0],o+u+c,l+u,o+2*u+c,l+u+h),f([[t,e,a],[s,e,a],[s,r,a],[t,r,a]],[0,0,1],o+2*u+c,l+u,o+2*(u+c),l+u+h)}function kl(...i){let t={pos:[],nor:[],uv:[]};for(let e of i)wy(t,...e);return{pos:new Float32Array(t.pos),nor:new Float32Array(t.nor),uv:new Float32Array(t.uv),count:t.pos.length/3}}var Dl=9,Qu=kl([[-7,0,-7],[7,10,7],0,19]),tf=kl([[-7,Dl,-7],[7,14,7],0,0],[[-1,7,7],[1,11,8],0,0]),ef=kl([[-5,9,-5],[5,10.05,5],0,19]),Ae={mul(i,t){let e=new Float32Array(16);for(let n=0;n<4;n++)for(let s=0;s<4;s++){let r=0;for(let a=0;a<4;a++)r+=i[a*4+s]*t[n*4+a];e[n*4+s]=r}return e},translate:(i,t,e)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,i,t,e,1]),rotY(i){let t=Math.cos(i),e=Math.sin(i);return new Float32Array([t,0,-e,0,0,1,0,0,e,0,t,0,0,0,0,1])},rotX(i){let t=Math.cos(i),e=Math.sin(i);return new Float32Array([1,0,0,0,0,t,e,0,0,-e,t,0,0,0,0,1])},rotZ(i){let t=Math.cos(i),e=Math.sin(i);return new Float32Array([t,e,0,0,-e,t,0,0,0,0,1,0,0,0,0,1])},perspective(i,t,e,n){let s=1/Math.tan(i/2),r=1/(e-n);return new Float32Array([s/t,0,0,0,0,s,0,0,0,0,(n+e)*r,-1,0,0,2*n*e*r,0])}},Sy=Ae.mul(Ae.translate(0,.02,-3.05),Ae.rotX(.4)),ct=null,wi=null,qe=null,va=null,In=null,Il={};function Ey(){if(wi=document.createElement("canvas"),wi.width=wi.height=480,ct=wi.getContext("webgl",{alpha:!0,antialias:!0,premultipliedAlpha:!0,preserveDrawingBuffer:!0}),!ct)return!1;let i=(s,r)=>{let a=ct.createShader(s);return ct.shaderSource(a,r),ct.compileShader(a),ct.getShaderParameter(a,ct.COMPILE_STATUS)?a:null},t=i(ct.VERTEX_SHADER,`attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 mvp;uniform mat4 model;varying vec2 vt;varying float vl;
void main(){vec3 w=normalize((model*vec4(n,0.0)).xyz);vl=.56+.44*max(dot(w,normalize(vec3(.5,.85,.65))),0.)+.14*max(dot(w,normalize(vec3(-.7,.25,-.3))),0.);vt=t;gl_Position=mvp*vec4(p,1.);}`),e=i(ct.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D tex;uniform vec3 glow;uniform float emit;varying vec2 vt;varying float vl;
void main(){vec3 c=texture2D(tex,vt).rgb*vl;gl_FragColor=vec4(mix(c,glow,emit),1.);}`);if(!t||!e||(qe=ct.createProgram(),ct.attachShader(qe,t),ct.attachShader(qe,e),ct.linkProgram(qe),!ct.getProgramParameter(qe,ct.LINK_STATUS)))return!1;In={p:ct.getAttribLocation(qe,"p"),n:ct.getAttribLocation(qe,"n"),t:ct.getAttribLocation(qe,"t"),mvp:ct.getUniformLocation(qe,"mvp"),model:ct.getUniformLocation(qe,"model"),glow:ct.getUniformLocation(qe,"glow"),emit:ct.getUniformLocation(qe,"emit"),tex:ct.getUniformLocation(qe,"tex")};let n=s=>["pos","nor","uv"].map(r=>{let a=ct.createBuffer();return ct.bindBuffer(ct.ARRAY_BUFFER,a),ct.bufferData(ct.ARRAY_BUFFER,s[r],ct.STATIC_DRAW),a});return va={base:[n(Qu),Qu.count],floor:[n(ef),ef.count],lid:[n(tf),tf.count]},ct.enable(ct.DEPTH_TEST),!0}function Ay(i){let t=Il[i];if(t)return t.ready?t.texture:null;let e=Il[i]={texture:ct.createTexture(),ready:!1},n=new Image;return n.crossOrigin="anonymous",n.onload=()=>{ct.bindTexture(ct.TEXTURE_2D,e.texture),ct.texImage2D(ct.TEXTURE_2D,0,ct.RGBA,ct.RGBA,ct.UNSIGNED_BYTE,n);for(let[s,r]of[["MIN_FILTER","NEAREST"],["MAG_FILTER","NEAREST"],["WRAP_S","CLAMP_TO_EDGE"],["WRAP_T","CLAMP_TO_EDGE"]])ct.texParameteri(ct.TEXTURE_2D,ct["TEXTURE_"+s],ct[r]);e.ready=!0,gn()},n.onerror=()=>setTimeout(()=>{delete Il[i],gn()},5e3),n.src=`${rf}${Ma[i].picture}.png`,null}function Ll([i,t],e,n,s,r){ct.uniformMatrix4fv(In.model,!1,e),ct.uniformMatrix4fv(In.mvp,!1,Ae.mul(n,Ae.mul(Sy,e))),ct.uniform1f(In.emit,s),ct.uniform3fv(In.glow,r),[[In.p,3],[In.n,3],[In.t,2]].forEach(([a,o],l)=>{ct.bindBuffer(ct.ARRAY_BUFFER,i[l]),ct.enableVertexAttribArray(a),ct.vertexAttribPointer(a,o,ct.FLOAT,!1,0,0)}),ct.drawArrays(ct.TRIANGLES,0,t)}var Ol=new Set,os=new Set,Ul=i=>1-Math.pow(1-i,3);function Ty(i,t){let e=i.el,n=e.getBoundingClientRect();if(!n.width)return;let s=Math.min(vy(),480/Math.max(n.width,n.height)),r=Math.max(1,Math.round(n.width*s)),a=Math.max(1,Math.round(n.height*s));(i.canvas.width!==r||i.canvas.height!==a)&&(i.canvas.width=r,i.canvas.height=a);let o=sf.matches,l=t/1e3*(o?.45:1)+i.phase,c=My(e),h=Ay(c),u=Ma[i.prize]?.glow||Ma[c].glow,f=by(u).map(S=>S/255);if(!h)return;let d=e.dataset.chestState||(i.hover?"hover":"");d!==i.state&&(i.state=d,i.since=t,d==="open"&&Ry(i,46));let g=(t-i.since)/1e3,x=0,m=-.55+Math.sin(l*.55)*.38,p=0,M=o?0:Math.sin(l*1.3)*.018;if(d==="open")x=1.8*Ul(Math.min(1,g/.55)),m=-.35;else if(d==="shake")p=Math.sin(t/38)*.05,m=-.4+Math.sin(t/53)*.06,x=Math.max(0,Math.sin(t/90))*.08;else if(d==="hover")x=.32*Ul(Math.min(1,g/.35));else if(!o){let S=l%6.5/6.5;S>.78&&(x=Math.sin((S-.78)/.22*Math.PI)*.2)}i.lid=x,ct.viewport(0,wi.height-a,r,a),ct.scissor(0,wi.height-a,r,a),ct.enable(ct.SCISSOR_TEST),ct.clearColor(0,0,0,0),ct.clear(ct.COLOR_BUFFER_BIT|ct.DEPTH_BUFFER_BIT),ct.useProgram(qe),ct.activeTexture(ct.TEXTURE0),ct.bindTexture(ct.TEXTURE_2D,h),ct.uniform1i(In.tex,0);let y=Ae.perspective(.62,r/a,.1,20),b=d==="open"?.22*Ul(Math.min(1,g/.55)):0,w=Ae.mul(Ae.translate(0,M-.47-b,0),Ae.mul(Ae.rotY(m),Ae.rotZ(p))),R=Math.min(1,x/.6);Ll(va.base,w,y,0,f),Ll(va.floor,w,y,Math.min(.96,x*2),f);let A=Ae.mul(Ae.translate(0,Dl/16,-7/16),Ae.mul(Ae.rotX(-x),Ae.translate(0,-Dl/16,7/16)));Ll(va.lid,Ae.mul(w,A),y,0,f),ct.disable(ct.SCISSOR_TEST);let P=i.ctx;P.clearRect(0,0,r,a);let _=P.createRadialGradient(r/2,a*.8,0,r/2,a*.8,Math.min(r,a)*.42);if(_.addColorStop(0,`rgba(20, 14, 6, ${.26-M*4})`),_.addColorStop(1,"rgba(20, 14, 6, 0)"),P.save(),P.translate(r/2,a*.8),P.scale(1,.22),P.translate(-r/2,-a*.8),P.fillStyle=_,P.fillRect(0,0,r,a*2),P.restore(),P.drawImage(wi,0,0,r,a,0,0,r,a),R>0){let S=Math.min(r,a),Y=a*.52,J=P.createRadialGradient(r/2,Y,0,r/2,Y,S*.5);J.addColorStop(0,u+(d==="open"?"b0":"60")),J.addColorStop(1,u+"00"),P.save(),P.globalCompositeOperation="lighter",P.globalAlpha=R,P.fillStyle=J,P.fillRect(0,0,r,a),P.restore()}Cy(i,P,r,a,R,u,d,Math.min(.05,(t-(i.at||t))/1e3)),i.at=t,e.classList.contains("is-ready")||e.classList.add("is-ready"),e.classList.toggle("is-open",d==="open")}function Ry(i,t){for(let e=0;e<t;e++)i.sparks.push({x:(Math.random()-.5)*.5,y:.02,vx:(Math.random()-.5)*.9,vy:.7+Math.random()*1.1,life:1,size:1+Math.random()*1.6})}function Cy(i,t,e,n,s,r,a,o){let l=(a==="open"?54:s>.05?27:3.6)*(sf.matches?.4:1)*o;Math.random()<l&&i.sparks.push({x:(Math.random()-.5)*.42,y:.05,vx:(Math.random()-.5)*.12,vy:.25+Math.random()*.35,life:1,size:.8+Math.random()});let c=Math.min(e,n);t.save(),t.globalCompositeOperation="lighter",t.fillStyle=r,i.sparks=i.sparks.filter(h=>(h.life-=o*.7)>0);for(let h of i.sparks){h.x+=h.vx*o,h.y+=h.vy*o,h.vy-=o*.12;let u=e/2+h.x*c,f=n*.5-h.y*c,d=h.size*c/110;t.globalAlpha=Math.min(1,h.life*1.6),t.fillRect(u-d,f-d,d*2,d*2),t.globalAlpha*=.35,t.fillRect(u-d*2.4,f-d*.4,d*4.8,d*.8),t.fillRect(u-d*.4,f-d*2.4,d*.8,d*4.8)}t.restore()}var of=()=>[...os].filter(i=>!ks(i.el)),Nl=Ku(Bl),ba=0,nf=!1;function Bl(i){ba=0;let t=of();for(let n of t)Ty(n,i);let e=t.some(n=>n.hover||n.el.dataset.chestState);(!t.length||e)&&Nl.stop(),e?ba=requestAnimationFrame(Bl):t.length&&Nl.start()}function gn(){if(!(ba||Nl.on||!of().length))if(zl===void 0){if(nf)return;nf=!0,(window.requestIdleCallback||setTimeout)(()=>{wa()?gn():document.documentElement.classList.add("no-3d-chests")},{timeout:500})}else zl&&(ba=requestAnimationFrame(Bl))}document.addEventListener("coverchange",gn);var Fl="IntersectionObserver"in window?new IntersectionObserver(i=>{for(let t of i){let e=t.target.chest3d;e&&(t.isIntersecting?os.add(e):os.delete(e))}gn()},{rootMargin:"120px"}):null,Vs=class{constructor(t){this.el=t,this.canvas=document.createElement("canvas"),this.canvas.className="chest-canvas",this.canvas.setAttribute("aria-hidden","true"),t.append(this.canvas),Object.assign(this,{ctx:this.canvas.getContext("2d"),sparks:[],state:"",prize:"",since:0,lid:0,phase:Math.random()*6,hover:!1});let e=t.closest(".cosmetic-card, a, button")||t;e.addEventListener("pointerenter",()=>{this.hover=!0,gn()}),e.addEventListener("pointerleave",()=>{this.hover=!1,gn()}),t.chest3d=this,Ol.add(this),Fl?Fl.observe(t):os.add(this),gn()}show(t,e){this.prize=t==="open"?e:"",t!=="open"&&(this.sparks=[]),this.el.dataset.chestState=t,os.add(this),gn()}},zl,wa=()=>zl??=Ey();function lf(i=document.body){for(let t of i.querySelectorAll("[data-chest]"))t.chest3d||new Vs(t);for(let t of Ol)t.el.isConnected||(Fl?.unobserve(t.el),Ol.delete(t),os.delete(t));gn()}var Vl=16,jn=i=>{let t=Math.sin(i*127.1+311.7)*43758.5453;return t-Math.floor(t)},Py={g:["grass_block_top","grass_block_side","dirt"],d:"dirt",s:"stone",c:"cobblestone",m:"mossy_cobblestone",o:"moss_block",a:"andesite",t:"tuff",v:"gravel",w:["snow","grass_block_snow","dirt"],n:"snow",i:"packed_ice",b:"blue_ice",y:"sand",z:["sandstone_top","sandstone","sandstone_bottom"],x:["sandstone_top","cut_sandstone","sandstone_top"],p:"spruce_planks",l:["spruce_log_top","spruce_log"],r:["cherry_log_top","cherry_log"],M:"magma",N:"netherrack",B:["basalt_top","basalt_side"],C:["crimson_nylium","crimson_nylium_side","netherrack"],S:"shroomlight",A:"amethyst_block",G:"budding_amethyst",K:"calcite",D:"smooth_basalt",E:"end_stone",R:"end_stone_bricks",P:"purpur_block",Q:["quartz_block_top","quartz_block_side","quartz_block_bottom"],I:["quartz_pillar_top","quartz_pillar_side"],H:["chiseled_quartz_block_top","chiseled_quartz_block"],L:"sea_lantern",O:"obsidian",Y:"crying_obsidian",X:"black_concrete",F:["pearlescent_froglight_top","pearlescent_froglight_side"],J:"light_gray_concrete_powder","#":""},Iy={M:.62,S:1,L:1,F:1,Y:.8},Hs=[{to:[0,1,0],kind:0,light:1,at:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]},{to:[0,-1,0],kind:2,light:.5,at:[[0,0,1],[0,0,0],[1,0,0],[1,0,1]]},{to:[0,0,1],kind:1,light:.8,at:[[0,1,1],[0,0,1],[1,0,1],[1,1,1]]},{to:[0,0,-1],kind:1,light:.8,at:[[1,1,0],[1,0,0],[0,0,0],[0,1,0]]},{to:[1,0,0],kind:1,light:.6,at:[[1,1,1],[1,0,1],[1,0,0],[1,1,0]]},{to:[-1,0,0],kind:1,light:.6,at:[[0,1,0],[0,0,0],[0,0,1],[0,1,1]]}],Hl=class{constructor(t){this.names=t,this.faces=[],this.halos=[],this.drifts=[],this.pulse=[1.6,0],this.solid=new Set}tile(t){let e=this.names.indexOf(t);return e<0?null:[e%Vl,Math.floor(e/Vl)]}face(t,e,[n,s,r,a],o,{glow:l=0,top:c=0}={}){let h=e?this.tile(e):null;this.faces.push({corners:t,plain:!h,uv:[[n,s],[n,a],[r,a],[r,s]].map(([u,f])=>[(h?.[0]||0)*16+u,(h?.[1]||0)*16+f]),light:o,glow:l,top:c})}layers(t,e=-1){let n=[];t.forEach((s,r)=>s.forEach((a,o)=>[...a].forEach((l,c)=>{if(l==="."||l===" ")return;let h=[(a.length-1)/2-c,e-r,o-(s.length-1)/2];n.push([l,h]),this.solid.add(h.join())})));for(let[s,r]of n)this.cube(s,r)}cube(t,[e,n,s]){let r=(...l)=>this.solid.has([e+l[0],n+l[1],s+l[2]].join()),a=Py[t],o=t==="#";for(let{to:l,kind:c,light:h,at:u}of Hs){if(r(...l))continue;let f=u.map(g=>{if(o)return[1,.7,.8,.8,.9,.9][Hs.findIndex(R=>R.to===l)];let x=g.map((R,A)=>l[A]?l[A]:R?1:-1),m=[0,1,2].filter(R=>!l[R]),p=l.map((R,A)=>A===m[0]?x[A]:R),M=l.map((R,A)=>A===m[1]?x[A]:R),y=r(...p),b=r(...M),w=y&&b||r(...x);return h*(1+(y?.2:1)+(b?.2:1)+(w?.2:1))/4}),d=Array.isArray(a)?a.length===2?a[c===1?1:0]:a[c]:a;this.face(u.map(g=>[e-.5+g[0],n+g[1],s-.5+g[2]]),d,[0,0,16,16],f,{glow:Iy[t]||0,top:!c&&n>-1.5?1:0})}}box([t,e,n],s,r,a,o=0){let l=-t;for(let{kind:c,light:h,at:u}of Hs){let f=a[c];f&&this.face(u.map(d=>[l-.5+(d[0]?r[0]:s[0])/16,e+(d[1]?r[1]:s[1])/16,n-.5+(d[2]?r[2]:s[2])/16]),f[0],f.slice(1),Array(4).fill(h),{glow:o,top:0})}}plant(t,e,n,s,{glow:r=0,size:a=1}={}){e=-e;let o=.45*a,l=(jn(e*3.1+s*7.7)-.5)*.3,c=(jn(e*5.9+s*2.3+1)-.5)*.3;for(let[h,u]of[[-o,-o],[-o,o]]){let f=e+l,d=s+c;this.face([[f+h,n+a,d+u],[f+h,n,d+u],[f-h,n,d-u],[f-h,n+a,d-u]],t,[0,0,16,16],Array(4).fill(1),{glow:r})}}lies(t,e,n,s,r=0){e=-e;let a=[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map((o,l,c)=>c[(l+r)%4]);this.face(a.map(([o,l])=>[e+o,n+.06+jn(e+s)*.03,s+l]),t,[0,0,16,16],Array(4).fill(1))}lantern(t,e,n){let s=[t,e,n],r=["lantern",0,2,6,9],a=["lantern",0,9,6,15];this.box(s,[5,0,5],[11,7,11],[a,r,a],1),this.box(s,[6,7,6],[10,9,10],[["lantern",1,10,5,14],["lantern",1,0,5,2],null],1)}post(t,e,n,s=0,r=16){let a=["spruce_planks",6,6,10,10];this.box([t,e,n],[6,s,6],[10,r,10],[a,["spruce_planks",6,16-r,10,16-s],a])}rod(t,e,n){this.box([t,e,n],[7,1,7],[9,16,9],[["end_rod",2,0,4,2],["end_rod",0,0,2,15],null],1),this.box([t,e,n],[6,0,6],[10,1,10],[["end_rod",2,2,6,6],["end_rod",2,6,6,7],null],1)}cactus(t,e,n){t=-t;for(let[s,r]of[[2,[0,0,15]],[3,[0,0,1]],[4,[15,0,0]],[5,[1,0,0]]]){let{light:a,at:o}=Hs[s];this.face(o.map(l=>s<4?[t-.5+l[0],e+l[1],n-.5+r[2]/16]:[t-.5+r[0]/16,e+l[1],n-.5+l[2]]),"cactus_side",[0,0,16,16],Array(4).fill(a))}this.face(Hs[0].at.map(s=>[t-.5+s[0],e+1,n-.5+s[2]]),"cactus_top",[0,0,16,16],Array(4).fill(1))}azalea(t,e,n){this.box([t,e,n],[0,5,0],[16,16,16],[["flowering_azalea_top",0,0,16,16],["flowering_azalea_side",0,0,16,11],null]),this.plant("azalea_plant",t,e,n)}chorus(t,e,n,s){for(let r=0;r<s;r++)this.box([t,e+r,n],[4,0,4],[12,16,12],[["chorus_plant",4,4,12,12],["chorus_plant",4,0,12,16],["chorus_plant",4,4,12,12]]);this.box([t,e+s,n],[2,0,2],[14,12,14],[["chorus_flower",2,2,14,14],["chorus_flower",2,2,14,14],["chorus_flower",2,2,14,14]],.3)}halo(t,e,n,s,r,a=1){this.halos.push({x:-t,y:e,z:n,half:s/2,colour:He(r),strength:a})}drift(t,e){this.drifts.push({n:t,...e})}breathe(t=1.6,e=.2){this.pulse=[t,e]}},cf={grass(i){i.layers([["ggg","ggg","gg."],[".dd","ddd",".d."],["...","ds.",".s."]]),i.plant("short_grass",-1,0,-1),i.plant("poppy",0,0,-1),i.plant("dandelion",0,0,1),i.plant("short_grass",-1,0,0)},isle(i){i.layers([["ggg","ggg",".gg"],["ddd","ddd",".dd"],[".s.","sds",".s."],["...",".s.","..."]]),i.azalea(-1,0,-1),i.plant("oxeye_daisy",0,0,-1),i.plant("allium",-1,0,0),i.plant("cornflower",1,0,1),i.plant("short_grass",1,0,-1)},cloud(i){i.layers([["###","###",".##"],["...",".##",".#."]])},sand(i){i.layers([["yyy","yyy","yy."],[".zz","zzz",".z."],["...","xx.",".x."]]),i.cactus(-1,0,-1),i.plant("dead_bush",-1,0,1)},planks(i){i.layers([["ppp","ppp","ppp"]]);for(let[t,e]of[[-1,-1],[1,-1],[-1,1],[1,1]])for(let n of[-2,-3])i.post(t,n,e);i.post(-1,0,-1),i.lantern(-1,1,-1),i.halo(-1,1.3,-1,2.6,"#ff9a3d",.5),i.breathe(2.4,.12)},blossom(i){i.layers([["ggg","ggg","gg."],[".dd","ddd",".d."],["...","ds.",".s."]]),i.plant("cherry_sapling",-1,0,-1),i.lies("pink_petals",0,0,-1),i.lies("pink_petals",1,0,0,1),i.lies("pink_petals",-1,0,1,2),i.lies("pink_petals",-1,0,0,3)},snow(i){i.layers([["www","www","ww."],[".dd","ddd",".d."],["...","ds.",".s."]]),i.box([-1,0,-1],[0,0,0],[16,4,16],[["snow",0,0,16,16],["snow",0,12,16,16],null]),i.box([0,0,-1],[0,0,0],[16,2,16],[["snow",0,0,16,16],["snow",0,14,16,16],null]),i.box([-1,0,1],[0,0,0],[16,2,16],[["snow",0,0,16,16],["snow",0,14,16,16],null]),i.plant("spruce_sapling",-1,.25,-1),i.plant("sweet_berry_bush_stage3",-1,0,0)},ice(i){i.layers([["b..","...","..."],["b..","...","..."],["iii","iii","bi."],[".bi","iii",".i."],["...",".b.","..."]],1),i.halo(0,-.2,0,4.4,"#6fb6ff",.22)},neon(i){i.layers([["FXF","XYX","FXF"],[".O.","OYO",".O."]]),i.rod(-1,0,-1),i.rod(-1,0,1),i.halo(0,-.6,0,5.2,"#c07bff",.5),i.breathe(2,.14)},magma(i){i.layers([["CMC","MCM","CM."],[".NM","NNN",".N."],["...","NB.","..."],["...",".B.","..."]]),i.plant("crimson_fungus",-1,0,-1),i.plant("crimson_roots",-1,0,1),i.plant("fire_0",0,0,-1,{glow:1}),i.halo(0,-.4,0,4.6,"#ff5a1c",.4),i.breathe(2.6,.16),i.drift(10,{art:"flame",colours:["#ffffff"],size:.07,rise:!0,speed:.4,radius:[.6,1.7],height:[-1.4,2.2]})},amethyst(i){i.layers([["A..","...","..."],["AGK","AAA","DA."],[".KD","DAK",".D."],["...",".D.","..."]],0),i.plant("amethyst_cluster",-1,1,-1,{glow:.55}),i.plant("amethyst_cluster",-1,0,1,{glow:.55}),i.plant("large_amethyst_bud",0,0,-1,{glow:.45}),i.halo(0,-.3,0,4.4,"#9a6bff",.34),i.breathe(1.3,.2),i.drift(8,{art:"end_rod",colours:["#d7b6ff","#a97bff"],size:.045,speed:.22,radius:[1.1,1.8],height:[-.6,1.9]})},end(i){i.layers([["EEE","EEE","EE."],["EE.","EEE",".E."],["...","EE.",".E."],["...",".E.","..."]]),i.chorus(-1,0,-1,1),i.halo(0,-.8,0,5,"#9a6bff",.3),i.breathe(1.4,.2),i.drift(10,{art:"portal",colours:["#c9a0ff","#8c5cff"],size:.05,speed:.22,radius:[1.1,2],height:[-1,2.1]})},quartz(i){i.layers([["HQH","QLQ","HQH"],["...",".I.","..."],["...",".I.","..."],[".Q.","QHQ",".Q."]]),i.halo(0,.02,0,2.6,"#bfe6ff",.4),i.halo(0,-.6,0,4.4,"#46abff",.22),i.breathe(1.5,.16)},moon(i){i.layers([["t..","...","..."],["aaJ","aJv","Ja."],[".tt","tat",".t."],["...",".t.","..."]],0),i.halo(0,-.3,0,4.4,"#9fb7ff",.18)}},hf={grass:"grass",isle:"grass",blossom:"grass",snow:"snow",ice:"snow",planks:"planks",quartz:"planks",sand:"end",end:"end",moon:"end",amethyst:"end",cloud:"snow",neon:"deepslate",magma:"nylium"},Ly=`
#if __VERSION__ >= 300
#define edge centroid varying
#else
#define edge varying
#endif
attribute vec4 face;
edge vec2 vUv; varying vec4 vFace; varying vec3 vAt;
void main() {
  vUv = uv;
  vFace = face;
  vec4 at = modelMatrix * vec4(position, 1.);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,Uy=`
#if __VERSION__ >= 300
#define edge centroid varying
#else
#define edge varying
#endif
uniform sampler2D map; uniform vec3 light, under, pet; uniform float breath, there;
edge vec2 vUv; varying vec4 vFace; varying vec3 vAt;
void main() {
  vec4 t = vFace.w > .5 ? texture2D(map, vUv) : vec4(1.);
  if (t.a < .4) discard;
  vec3 lit = vFace.x * light;
  // Soft shadows under the feet, on the top of the platform only.
  if (vFace.z > .5) {
    float a = 1. - smoothstep(.08, .52, length(vAt.xz - under.xy));
    float b = 1. - smoothstep(.05, .42, length(vAt.xz - pet.xy));
    lit *= 1. - min(.55, .5 * a * under.z + .45 * b * pet.z);
  }
  gl_FragColor = vec4(t.rgb * max(lit, vec3(vFace.y * breath)), there);
}`,Sa=class{constructor(t,e){this.kind=cf[t]?t:"grass",this.kit=e;let n=e.game.blocks,s=this.plan=new Hl(n),r=Math.ceil(n.length/Vl)*16;cf[this.kind](s);let a=[],o=[],l=[],c=[];for(let u of s.faces){let f=a.length/3;u.corners.forEach((d,g)=>{a.push(...d),o.push(u.uv[g][0]/256,u.uv[g][1]/r),l.push(u.light[g]??u.light,u.glow,u.top,u.plain?0:1)}),u.light[0]+u.light[2]>u.light[1]+u.light[3]?c.push(f,f+1,f+3,f+1,f+2,f+3):c.push(f,f+1,f+2,f,f+2,f+3)}let h=new me;h.setAttribute("position",new qt(a,3)),h.setAttribute("uv",new qt(o,2)),h.setAttribute("face",new qt(l,4)),h.setIndex(c),this.map=e.texture("game/blocks.png"),this.material=new le({vertexShader:Ly,fragmentShader:Uy,transparent:!0,side:ye,uniforms:{map:{value:this.map},light:{value:new L(1,1,1)},breath:{value:1},there:{value:0},under:{value:new L},pet:{value:new L}}}),this.mesh=new Vt(h,this.material),this.mesh.frustumCulled=!1,this.mesh.renderOrder=-1,this.there=1,this.bits=s.drifts.flatMap((u,f)=>Array.from({length:u.n},(d,g)=>({o:u,colour:He(u.colours[g%u.colours.length]),a:jn(g*3.3+1+f)*Math.PI*2,r:u.radius[0]+jn(g*5.7+2)*(u.radius[1]-u.radius[0]),phase:jn(g*7.1+3),turn:jn(g*2.3+4)>.5?1:-1,size:u.size*(.7+.6*jn(g*9.1+5))})))}show({raised:t,x:e,z:n,yaw:s,shade:r,pet:a,light:o,tone:l,time:c,pen:h,out:u}){if(this.there+=((t?1:0)-this.there)*.2,this.mesh.visible=this.there>.01&&!!this.map.userData.ready,!this.mesh.visible)return;this.mesh.position.set(e,-.004,n),this.mesh.rotation.y=-s;let f=this.material.uniforms,[d,g]=this.plan.pulse,x=1-g/2+g/2*Math.sin(c*d);f.light.value.set(...l.map(y=>(y+o)/2)),f.breath.value=x,f.there.value=this.there,f.under.value.set(...r),f.pet.value.set(...a);let m=Math.cos(s),p=Math.sin(s),M=(y,b,w)=>[e+y*m-w*p,b,n+y*p+w*m];for(let y of this.plan.halos)h.board(u.light("glow"),...M(y.x,y.y,y.z),y.half,y.half,0,y.colour,y.strength*x*this.there*(.4+u.bloom*.6));for(let y of this.bits){let{o:b}=y,[w,R]=b.height,A=R-w,P=y.a,_;b.rise?(_=w+(y.phase+c*b.speed/A)%1*A,P+=Math.sin(c*.7+y.phase*6.28)*.12):(P+=c*b.speed*y.turn,_=w+A*(.5+.5*Math.sin(c*.5+y.phase*6.28)));let S=b.rise?Math.min(1,(R-_)/A*3):.6+.4*Math.sin(c*1.7+y.phase*9),Y=this.kit.particle(b.art,Math.floor(y.phase*97)%this.kit.game.particles[b.art].length);h.board(u.light("particles"),...M(Math.cos(P)*y.r,_,Math.sin(P)*y.r),y.size,y.size,0,y.colour,.9*S*this.there,Y)}}dispose(){this.mesh.geometry.dispose(),this.material.dispose()}};af("art/chest/");var uf=()=>window.forumAssetOrigin||"https://forum-minecraft.ru",Wl=()=>document.documentElement.classList.contains("quiet"),Dy=matchMedia("(prefers-reduced-motion: reduce)");function Oy(i,t,e){i.width=24,i.height=36;let n=i.getContext("2d");n.imageSmoothingEnabled=!1;let s=t.width/64,r=(l,c,h,u,f,d,g=!1)=>{n.save(),n.translate(f+(g?h:0),d),g&&n.scale(-1,1),n.drawImage(t,l*s,c*s,h*s,u*s,0,0,h,u),n.restore()},a=t.height===t.width,o=e?3:4;r(8,8,8,8,8,2),r(40,8,8,8,8,2),r(20,20,8,12,8,10),r(44,20,o,12,8-o,10),r(a?36:44,a?52:20,o,12,16,10,!a),r(4,20,4,12,8,22),r(a?20:4,a?52:20,4,12,12,22,!a),a&&(r(20,36,8,12,8,10),r(44,36,o,12,8-o,10),r(52,52,o,12,16,10),r(4,36,4,12,8,22),r(4,52,4,12,12,22))}var Gs=null;function Xl(i=""){if(Gs?.version!==i){let t=ol(`${uf()}/static/looks/`,i).then(n=>(n.origin=uf(),n)),e=Gs={version:i,kit:t};t.catch(()=>{Gs===e&&(Gs=null)})}return Gs.kit}var df=()=>!!window.forumLooks.busy?.(),Ny=()=>document.querySelector("dialog[open]")||df()?1/0:document.hasFocus()?14:48,Yt=null,Ye=null,ls=null,Gl="",Aa={},Ea=0;async function Fy(i,{version:t,wear:e,stand:n="grass",hour:s="evening",views:r,onact:a,onlook:o,wheel:l=!0}){let c=++Ea,h=await Xl(t);if(c!==Ea||!i.isConnected)return null;if(Yt&&ls!==h&&zy(),ls=h,Yt||(Ye=document.createElement("canvas"),Ye.className="skin-live",Ye.tabIndex=0,Ye.setAttribute("role","img"),Gl=""),Ye.setAttribute("aria-label",i.dataset.stageLabel||"\u041F\u0435\u0440\u0441\u043E\u043D\u0430\u0436. \u041F\u0435\u0440\u0435\u0442\u0430\u0449\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u044C"),Ye.hidden=!1,i.prepend(Ye),Yt)Yt.fit(),Yt.world.go(null,s),pf(e());else try{Aa=e(),Yt=new ga(h,Ye,{backdrop:!1,patch:2.4,hour:s,wear:Aa,pace:Ny,still:Wl,pitch:[-4,50],views:r,onact:(...u)=>Yt?.options.act?.(...u),onlook:(...u)=>Yt?.options.seen?.(...u)})}catch(u){throw Ye.remove(),Ye=Yt=null,u}return Yt.options.views=r,Yt.options.wheel=l,Yt.options.act=a,Yt.options.seen=o,mf(n),Yt.look("body"),Object.assign(Yt.view,Yt.goal),await Yt.ready,c!==Ea?null:(Yt.act("stand"),Yt)}function pf(i){if(!Yt)return Promise.resolve();let t=ya(i,Aa);return Aa=i,Object.keys(t).length?Yt.wear(t):Promise.resolve()}function mf(i){!Yt||Gl===i||(Gl=i,Yt.world.mount(new Sa(i,ls)),Yt.world.place(hf[i]||"grass"),Yt.run&&Yt.paint())}function zy(){Yt?.dispose(),Ye?.remove(),Yt=Ye=null}var xn=null,ff=null;async function ky(i,t,e){let n=[...i.querySelectorAll("canvas[data-live]")].filter(r=>!r.liveTile),s=await Xl(t);xn&&ff!==s&&(xn.dispose(),xn=null),xn?Object.keys(ya(e,xn.base)).length&&xn.change({wear:e}):(ls||=s,xn=new xa(s,{wear:e,still:Wl,hidden:r=>df()||!!document.querySelector("dialog[open]")&&!r.canvas.closest("dialog")}),ff=s);for(let r of xn.tiles)r.canvas.isConnected||xn.remove(r.canvas);for(let r of n)if(!(!r.isConnected||r.liveTile))try{let a=xn.add(r,Rl(JSON.parse(r.dataset.live)));r.dataset.first!==void 0&&(a.hover=!0)}catch(a){console.warn("live picture",a)}}document.addEventListener("live",i=>i.target.closest(".thumb, .live-host")?.classList.add("is-live"));window.forumLooks={open:Xl,mount:Fy,dress:pf,platform:mf,enliven:ky,front:Oy,away(){Ea++,Ye?.remove()},get stage(){return Ye?.isConnected?Yt:null},get calm(){return Wl()||Dy.matches},actionOf:(i,t)=>Al(i,typeof t=="object"?t:ls?.looks[i]?.[t]),outfit:(i,t)=>Zu(ls,i,t),chests:i=>wa()&&lf(i),chest:i=>wa()?i.chest3d||new Vs(i):null,carBar(i,t){let e=new _a(i,t);return n=>Yt&&e.show(Yt,n,hl)},changes:ya,DENSITY:qu,isUsed:Cl,readTune:Is,slotOf:Tl,tileOf:Rl,tryOn:Ju,VIEWS:Xu,without:ju,writeTune:al};})();
/*! Bundled license information:

three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2023 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
