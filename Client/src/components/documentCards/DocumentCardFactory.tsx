import React from 'react';
import { AadhaarCardMock, type DocCardValues } from './AadhaarCardMock';
import { PanCardMock } from './PanCardMock';
import { MarksheetMock } from './MarksheetMock';
import { PhotoCardMock } from './PhotoCardMock';
import { GenericDocCard } from './GenericDocCard';

interface DocumentCardFactoryProps {
  docType: string;
  mode: 'edit' | 'preview';
  verified?: boolean;
  values: DocCardValues;
  onChange?: (patch: Partial<DocCardValues>) => void;
}

export const DocumentCardFactory: React.FC<DocumentCardFactoryProps> = ({
  docType,
  mode,
  verified = false,
  values,
  onChange,
}) => {
  if (docType === 'aadhaar') {
    return <AadhaarCardMock mode={mode} verified={verified} values={values} onChange={onChange} />;
  }
  if (docType === 'pan') {
    return <PanCardMock mode={mode} verified={verified} values={values} onChange={onChange} />;
  }
  if (
    docType === 'marksheet_10' ||
    docType === 'marksheet_12' ||
    docType === 'degree_certificate' ||
    docType === 'class_10' ||
    docType === 'class_12'
  ) {
    return (
      <MarksheetMock
        docType={docType}
        mode={mode}
        verified={verified}
        values={values}
        onChange={onChange}
      />
    );
  }
  if (docType === 'photo' || docType === 'passport_photo') {
    return <PhotoCardMock mode={mode} verified={verified} values={values} onChange={onChange} />;
  }
  return (
    <GenericDocCard
      docType={docType}
      mode={mode}
      verified={verified}
      values={values}
      onChange={onChange}
    />
  );
};
