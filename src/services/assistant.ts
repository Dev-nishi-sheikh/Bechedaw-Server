import { Category, Listing } from '../models/index.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const escapeRegex=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function amount(value:string,scale?:string){const numeric=Number(value.replaceAll(',',''));return Number.isFinite(numeric)?numeric*(scale?.toLowerCase()==='k'?1000:1):undefined;}
export async function searchMarketplace(message:string){
  const lower=message.toLowerCase();const priceMatch=lower.match(/\b(?:under|below|max(?:imum)?(?: budget)?)\s*৳?\s*(\d[\d,.]*)\s*(k)?\b/);const maxPrice=priceMatch?amount(priceMatch[1],priceMatch[2]):undefined;
  const locationMatch=message.match(/\bin\s+([A-Za-z][A-Za-z .'-]{1,35}?)(?=\s+(?:under|below|for|with|condition)\b|[,.;!?]|$)/i);const location=locationMatch?.[1]?.trim();
  const condition=lower.includes('like new')?'Like New':lower.includes('refurbished')?'Refurbished':/\bnew\b/.test(lower)?'New':/\bused|pre[- ]?owned|second[- ]?hand\b/.test(lower)?'Used':undefined;
  const categories=await Category.find().select('_id name').lean();const category=categories.find(item=>lower.includes(item.name.toLowerCase()));
  const terms=message.toLowerCase().replace(/\b(?:under|below|max(?:imum)?(?: budget)?)\s*৳?\s*[\d,.]+\s*k?\b/g,' ').replace(/\bin\s+[a-z][a-z .'-]{1,35}/ig,' ').replace(/\b(?:like new|refurbished|used|pre[- ]?owned|second[- ]?hand|new)\b/ig,' ').replace(/[^a-z0-9\s-]/g,' ').split(/\s+/).filter(word=>word.length>2&&!['the','and','for','with','need','want','looking','find','show','please','under','from','that','this','item','items'].includes(word)).slice(0,8).join(' ');
  const filter:Record<string,unknown>={status:'approved'};if(maxPrice!==undefined)filter.price={$lte:maxPrice};if(location)filter.location=new RegExp(escapeRegex(location),'i');if(condition)filter.condition=condition;if(category)filter.category=category._id;if(terms)filter.$text={$search:terms};
  return await Listing.find(filter).select('title price condition location images').populate('category','name').sort({featured:-1,createdAt:-1}).limit(8).lean();
}
export async function assistantReply(message:string,listings:unknown[]){
  const fallback=listings.length?`I found ${listings.length} matching marketplace listing${listings.length===1?'':'s'}. The cards below contain the current details from Bechedaw.`:'I couldn’t find a matching listing in the marketplace. Try a different item or location.';
  if(!process.env.GEMINI_API_KEY)return fallback;
  try{const model=new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({model:process.env.GEMINI_MODEL??'gemini-2.0-flash'});const response=await model.generateContent(`You are Bechedaw Assistant. Answer the user briefly. Do not name, describe, price, or claim availability for any product. Product details are displayed separately from verified database results. Give general buying/selling guidance or explain the search outcome. User message: ${message}. Number of database matches: ${listings.length}.`);const answer=response.response.text().trim();return answer||fallback;}catch{return fallback;}
}
