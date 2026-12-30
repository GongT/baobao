1. **无扩展名的相对导入会被截断为 `.ts`，解析失败**  
   [`resolve.ts#L138-L142`](@idlebox/native-executer/src/tools/resolve.ts#L138-L142)

1. `ConfirmButton` 创建的异步控制器未使用，loading 与异常处理均失效  
   [`confirm-button.tsx#L18-L25`](@idlebox/browser-ant-design/src/component/buttons/confirm-button.tsx#L18-L25)

1. `Slave` 状态继承不会同步挂载时已有的父状态  
   [`bundle.tsx#L61-L69`](@idlebox/browser-react/src/context/basic/bundle.tsx#L61-L69)
