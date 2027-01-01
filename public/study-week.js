(()=>{
 const f=document.getElementById('weekForm')
 const result=document.getElementById('weekResult')
 if(!f||!result)return
 function render(e){
  e?.preventDefault()
  const [a,b,budget,first]=f.elements
  const topics=[a.value.trim()||'First topic',b.value.trim()||'Second topic']
  const actions=['Attempt a question before reading the solution','Write the steps from memory','Try a new example under time pressure']
  result.replaceChildren()
  for(let i=0;i<7;i++){
   const li=document.createElement('li')
   const day=first.options[(first.selectedIndex+i)%7].text
   const title=document.createElement('b')
   title.textContent=day+' · '+(i<6?topics[i%2]:topics.join(' and '))
   li.append(title,document.createElement('br'),(i<6?actions[Math.floor(i/2)]:'Retest both topics')+' for '+(Number(budget.value)-5)+' minutes. Spend 5 minutes reviewing errors.')
   result.append(li)
  }
 }
 f.addEventListener('submit',render)
 render()
})()
