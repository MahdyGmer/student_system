import React from 'react';

export default function ApplicationLogo(props) {
    return (
        <img 
            {...props} 
            src="/images/logo.png" 
            alt="شعار مؤسسة بشائر الخير التعليمية الخاصة" 
            className={`${props.className} object-contain scale-[1.8] transform`}
            style={{ filter: 'drop-shadow(0 0 5px rgba(0,0,0,0.1))' }}
        />
    );
}
